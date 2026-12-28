/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { act, renderHook } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { FakeDatabase, SERVICE_KEY, createClient } from '../../../tests/edge-functions/fakes/supabase';
import { runtime } from '../../../tests/edge-functions/fakes/runtime';
import { stored } from '../../test/fakeIdb';

const mocks = vi.hoisted(() => ({
    user: { id: 'me' } as { id: string } | null, invoke: vi.fn(), key: vi.fn(), track: vi.fn(),
}));
vi.mock('idb-keyval', () => import('../../test/fakeIdb'));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock('@/lib/analytics', () => ({ trackEvent: mocks.track }));
vi.mock('@/lib/accountKey', () => ({ getAccountKey: mocks.key, useAccountKeyVersion: () => 0, LockedError: class extends Error {} }));
vi.mock('@/integrations/supabase/runtimeClient', () => ({
    supabase: {
        from: (table: string) => createClient('', SERVICE_KEY).from(table),
        auth: { getSession: async () => ({ data: { session: { access_token: 'secret-session-token' } } }) },
        functions: { invoke: mocks.invoke },
    },
}));

import { usePlaidLink } from '../usePlaidLink';

const bank = { name: 'First Bank', institution_id: 'ins_1' };
const opened = vi.fn();
let logged: string[];
beforeEach(() => {
    vi.clearAllMocks();
    stored.clear();
    runtime.database = new FakeDatabase();
    runtime.database.tables.portfolios = [{ id: 'portfolio', user_id: 'me' }];
    logged = [];
    for (const level of ['log', 'warn', 'error'] as const) vi.spyOn(console, level).mockImplementation((...parts) => { logged.push(JSON.stringify(parts)); });
    mocks.user = { id: 'me' };
    mocks.key.mockResolvedValue('the-key');
    mocks.invoke.mockImplementation(async (name: string) => ({
        data: name === 'plaid-link-token' ? { link_token: 'link' } : { accounts: [{ account_id: 'a', name: 'Everyday', type: 'depository', subtype: 'checking', mask: '4417', balance_current: 5 }], holdings: [] },
    }));
    // The person picks a bank and signs in there
    window.Plaid = { create: ({ onSuccess }) => ({ open: () => { opened(); onSuccess('public', { institution: bank }); } }) };
});

async function connect(options?: { mustSave: boolean }) {
    const { result } = renderHook(() => usePlaidLink());
    let statements!: Awaited<ReturnType<typeof result.current.openPlaidLink>>;
    await act(async () => { statements = await result.current.openPlaidLink('bank', options); });
    return { statements, error: result.current.error, status: result.current.status };
}

it('returns the accounts, asks to disconnect, and tells neither the server, the log nor analytics which bank it is', async () => {
    const { statements } = await connect({ mustSave: true });
    expect(statements).toEqual([expect.objectContaining({ institutionName: 'First Bank', accountId: '4417', extractedData: { checkingAccounts: 5 } })]);
    expect(mocks.invoke.mock.calls.map(([name, { body }]) => [name, body])).toEqual([
        ['plaid-link-token', { kind: 'bank' }], ['plaid-exchange-token', { public_token: 'public', read_once: true }],
    ]);
    expect(JSON.stringify([mocks.invoke.mock.calls, mocks.track.mock.calls, logged])).not.toMatch(/First Bank|ins_1/);
    expect(logged.join()).not.toContain('secret-session');
});

it.each([
    ['the key cannot be reached', () => mocks.key.mockRejectedValue(new Error('offline')), 'offline'],
    ['the person keeps data on this device only', () => stored.set('zakat-vault-mode', 'local'), 'this device only'],
    ['nobody is signed in', () => { mocks.user = null; }, 'sign in'],
])('does not connect a bank to save it when %s', async (_name, prepare, message) => {
    prepare();
    expect(await connect({ mustSave: true })).toMatchObject({ statements: null, error: expect.stringContaining(message) });
    expect(opened).not.toHaveBeenCalled();
    expect(mocks.invoke).not.toHaveBeenCalled();
});

it('fills in the calculator for a person who keeps data on this device only', async () => {
    stored.set('zakat-vault-mode', 'local');
    expect((await connect()).statements).toHaveLength(1);
});

it("loads Plaid's script only when a person links a bank, and says so if it is blocked", async () => {
    const plaid = window.Plaid;
    delete window.Plaid;
    let works = false;
    const append = vi.spyOn(document.head, 'append').mockImplementation((script) => {
        const { src, onload, onerror } = script as HTMLScriptElement;
        expect(src).toBe('https://cdn.plaid.com/link/v2/stable/link-initialize.js');
        if (works) window.Plaid = plaid;
        ((works ? onload : onerror) as () => void)();
    });
    renderHook(() => usePlaidLink());
    expect(append).not.toHaveBeenCalled();
    expect(await connect()).toMatchObject({ statements: null, error: expect.stringContaining('cdn.plaid.com') });
    works = true;
    expect((await connect()).statements).toHaveLength(1);
    expect((await connect()).statements).toHaveLength(1);
    expect(append).toHaveBeenCalledTimes(2);
});

it('shows no error when the person closes the window', async () => {
    window.Plaid = { create: ({ onExit }) => ({ open: () => onExit(null) }) };
    expect(await connect()).toEqual({ statements: null, error: null, status: 'idle' });
});

it('gives the reason when the balances could not be read', async () => {
    mocks.invoke.mockImplementation(async (name: string) => name === 'plaid-link-token' ? { data: { link_token: 'link' } } : { data: { error: 'login required' } });
    expect(await connect()).toMatchObject({ statements: null, error: 'login required', status: 'error' });
});
