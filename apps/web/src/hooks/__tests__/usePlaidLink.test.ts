/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { act, renderHook } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { FakeDatabase, SERVICE_KEY, createClient } from '../../../tests/edge-functions/fakes/supabase';
import { runtime } from '../../../tests/edge-functions/fakes/runtime';
import { stored } from '../../test/fakeIdb';

const mocks = vi.hoisted(() => ({
    user: { id: 'me' } as { id: string } | null, invoke: vi.fn(), key: vi.fn(), persist: vi.fn(), track: vi.fn(), toast: vi.fn(),
}));
vi.mock('idb-keyval', () => import('../../test/fakeIdb'));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock('@/lib/analytics', () => ({ trackEvent: mocks.track }));
vi.mock('@/lib/accountKey', () => ({ getAccountKey: mocks.key, useAccountKeyVersion: () => 0, LockedError: class extends Error {} }));
vi.mock('@/lib/plaidEncryptedPersistence', () => ({ persistPlaidData: mocks.persist }));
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
    mocks.persist.mockResolvedValue({ success: true });
    mocks.invoke.mockImplementation(async (name: string) => ({
        data: name === 'plaid-link-token' ? { link_token: 'link' } : { plaid_item_id: 'item', accounts: [{ account_id: 'a' }], holdings: [] },
    }));
    // The person picks a bank and signs in there
    window.Plaid = { create: ({ onSuccess }) => ({ open: () => { opened(); onSuccess('public', { institution: bank }); } }) };
});

async function connect() {
    const { result } = renderHook(() => usePlaidLink());
    let answer!: Awaited<ReturnType<typeof result.current.openPlaidLink>>;
    await act(async () => { answer = await result.current.openPlaidLink(); });
    return answer;
}

it('saves the bank with the account key, and tells neither the server, the log nor analytics which bank it is', async () => {
    expect(await connect()).toMatchObject({ success: true, accountsCount: 1 });
    expect(mocks.persist).toHaveBeenCalledWith('item', [{ account_id: 'a' }], [], 'the-key', 'portfolio', bank);
    expect(JSON.stringify([mocks.invoke.mock.calls, mocks.track.mock.calls, logged])).not.toMatch(/First Bank|ins_1/);
    expect(logged.join()).not.toContain('secret-session');
});

it.each([
    ['the key cannot be reached', () => mocks.key.mockRejectedValue(new Error('offline')), 'offline'],
    ['the person keeps data on this device only', () => stored.set('zakat-vault-mode', 'local'), 'this device only'],
    ['their portfolio cannot be read', () => runtime.database.failing.add('select portfolios'), 'failed'],
    ['nobody is signed in', () => { mocks.user = null; }, 'sign in'],
])('does not connect a bank when %s', async (_name, prepare, message) => {
    prepare();
    expect(await connect()).toMatchObject({ success: false, error: expect.stringContaining(message) });
    expect(opened).not.toHaveBeenCalled();
    expect(mocks.invoke).not.toHaveBeenCalled();
});

it('does not report success when the accounts could not be saved', async () => {
    mocks.persist.mockResolvedValue({ success: false, error: 'x' });
    expect((await connect()).success).toBe(false);
    expect(mocks.toast).not.toHaveBeenCalledWith(expect.objectContaining({ title: 'Bank connected!' }));
});
