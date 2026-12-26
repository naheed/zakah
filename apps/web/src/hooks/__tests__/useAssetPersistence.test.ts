/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FakeDatabase, SERVICE_KEY, createClient } from '../../../tests/edge-functions/fakes/supabase';
import { runtime } from '../../../tests/edge-functions/fakes/runtime';
import { stored } from '../../test/fakeIdb';

const state = vi.hoisted(() => ({ user: null as { id: string } | null }));
vi.mock('idb-keyval', () => import('../../test/fakeIdb'));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: state.user }) }));
vi.mock('@/integrations/supabase/runtimeClient', () => ({
    supabase: { from: (table: string) => createClient('', SERVICE_KEY).from(table) },
}));

import { startRecoveryPhrase, unlockAccountKey } from '@/lib/accountKey';
import { useAssetPersistence } from '../useAssetPersistence';

const items = [
    { description: 'Checking', amount: 1500.25, inferredCategory: 'CHECKING' },
    { description: 'Index fund', amount: 40000, inferredCategory: 'ETF' },
];

let db: FakeDatabase;
afterEach(() => vi.unstubAllGlobals());
beforeEach(() => {
    stored.clear();
    db = runtime.database = new FakeDatabase();
    state.user = { id: 'user-me' };
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
});

const open = () => renderHook(() => useAssetPersistence()).result;
/** Adds a statement as the upload does. */
async function add(hook: ReturnType<typeof open>, { bank = 'First Bank', date = '2026-02-28', name = 'Everyday', mask = '4417', amounts = items } = {}) {
    let result!: Awaited<ReturnType<typeof hook.current.persistExtraction>>;
    await act(async () => { result = await hook.current.persistExtraction(bank, date, amounts, 'liquid-assets', name, mask); });
    return result;
}

it('saves a statement with every amount, and shows its total as the balance', async () => {
    const hook = open();
    const saved = await add(hook);
    expect(saved).toMatchObject({ success: true, skipped: false });
    expect(await hook.current.fetchAccounts()).toEqual([expect.objectContaining({ institution_name: 'First Bank', type: 'CHECKING', mask: '4417', balance: 41500.25 })]);
    expect(await hook.current.fetchLineItems(saved.snapshotId!)).toEqual([
        expect.objectContaining({ description: 'Checking', amount: 1500.25, zakat_category: 'CASH_CHECKING' }),
        expect.objectContaining({ description: 'Index fund', amount: 40000, zakat_category: 'INVESTMENT_STOCK' }),
    ]);
});

it('does not count the same statement twice', async () => {
    const hook = open();
    await add(hook);
    expect(await add(hook)).toMatchObject({ success: true, skipped: true });
    expect(db.rows('asset_snapshots')).toHaveLength(1);
});

it('adds a newer statement to the same account, and uses the newest balance whatever the order', async () => {
    const hook = open();
    await add(hook);
    await add(hook, { date: '2026-01-31', amounts: [{ ...items[0], amount: 9 }] });
    expect(await hook.current.fetchAccounts()).toEqual([expect.objectContaining({ balance: 41500.25 })]);
    expect(db.rows('asset_snapshots')).toHaveLength(2);
});

it.each([
    ['another number', { mask: '9001' }],
    ['another name and no number', { name: 'Holiday savings', mask: '' }],
    ['another bank', { bank: 'Second Credit Union' }],
])('keeps an account with %s separate', async (_name, change) => {
    const hook = open();
    await add(hook);
    await add(hook, change);
    expect(await hook.current.fetchAccounts()).toHaveLength(2);
});

it('recognizes an account by name when one of the statements has no number', async () => {
    const hook = open();
    await add(hook, { mask: '' });
    await add(hook, { date: '2026-03-31' });
    expect(await hook.current.fetchAccounts()).toHaveLength(1);
});

it('saves nothing for a guest', async () => {
    state.user = null;
    expect((await add(open())).success).toBe(false);
    expect(db.tables).toEqual({});
});

it('reports a statement that could not be saved', async () => {
    db.failing.add('insert asset_snapshots');
    expect((await add(open())).success).toBe(false);
});

it('stores nothing that can be read', async () => {
    const saved = await add(open());
    expect(saved.success).toBe(true);
    expect(db.rows('asset_line_items')).toHaveLength(2);
    // Short values only as a whole value, because random ids and encrypted text can contain them
    expect(JSON.stringify(db.tables)).not.toMatch(/First Bank|Everyday|2026-02-28|Index fund|CHECKING|STOCK|[:"](4417|1500|41500|ETF)\b/);
});

it('saves nothing when the key cannot be reached', async () => {
    db.failing.add('select user_profiles');
    expect(await add(open())).toMatchObject({ success: false, error: expect.stringContaining('could not be reached') });
    expect(db.rows('asset_accounts')).toEqual([]);
});

it('saves nothing to the account for a person who chose "This Device Only"', async () => {
    stored.set('zakat-vault-mode', 'local');
    expect(await add(open())).toMatchObject({ success: false, error: expect.stringContaining('this device only') });
    expect(db.tables).toEqual({});
});

it('gives each account the items of its newest statement', async () => {
    const hook = open();
    await add(hook);
    await add(hook, { date: '2026-01-31', amounts: [{ ...items[0], amount: 9 }] });
    await add(hook, { bank: 'Second Credit Union', amounts: [{ ...items[0], amount: 77 }] });
    const accounts = await hook.current.fetchAccountsWithItems();
    expect(Object.fromEntries(accounts.map(account => [account.institution_name, account.lineItems.map(item => item.amount)])))
        .toEqual({ 'First Bank': [1500.25, 40000], 'Second Credit Union': [77] });
});

it('loads again once the phrase is entered on a new device', async () => {
    // jsdom has its own Uint8Array, which the encryption library does not accept
    vi.stubGlobal('Uint8Array', new TextEncoder().encode('').constructor);
    await add(open());
    const { phrase, finish } = await startRecoveryPhrase('user-me');
    await finish();
    stored.clear();
    const hook = open();
    const before = hook.current.fetchAccounts;
    expect(await before()).toEqual([]);
    await act(async () => { await unlockAccountKey('user-me', phrase); });
    expect(hook.current.fetchAccounts).not.toBe(before);
    expect(await hook.current.fetchAccounts()).toHaveLength(1);
});

it('does not show another person\'s accounts', async () => {
    await add(open());
    state.user = { id: 'user-other' };
    expect(await open().current.fetchAccounts()).toEqual([]);
});
