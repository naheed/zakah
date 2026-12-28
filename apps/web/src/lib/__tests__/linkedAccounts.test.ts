// @vitest-environment jsdom
/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { renderHook } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { FakeDatabase, createClient, SERVICE_KEY } from '../../../tests/edge-functions/fakes/supabase';
import { runtime } from '../../../tests/edge-functions/fakes/runtime';
import { stored } from '../../test/fakeIdb';

const ME = { id: 'user-me' };
vi.mock('idb-keyval', () => import('../../test/fakeIdb'));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: ME }) }));
vi.mock('@/integrations/supabase/runtimeClient', () => ({
    supabase: { from: (table: string) => createClient('', SERVICE_KEY).from(table) },
}));

import { useAssetPersistence } from '@/hooks/useAssetPersistence';
import { mapLineItemsToFormData, savedAccountNotice } from '../accountImportMapper';
import { toStatements, type PlaidAccountPayload } from '../linkedStatements';

let db: FakeDatabase;
beforeEach(() => {
    stored.clear();
    db = runtime.database = new FakeDatabase();
    db.tables.portfolios = [{ id: 'portfolio', user_id: ME.id }];
    vi.spyOn(console, 'error').mockImplementation(() => {});
});

const load = async () => {
    const { result } = renderHook(() => useAssetPersistence());
    return result.current.fetchAccountsWithItems();
};
const link = async (type: string, subtype: string | null) => {
    const account: PlaidAccountPayload = {
        account_id: 'a', name: 'Linked', official_name: null, type, subtype, mask: '1', balance_current: 5000,
        balance_available: null, balance_iso_currency_code: 'USD', is_active_trader: false,
    };
    const { result } = renderHook(() => useAssetPersistence());
    const [statement] = toStatements([account], []);
    expect(await result.current.saveStatement(statement, 'PLAID_API')).toMatchObject({ success: true });
};
/** An account saved before encryption. */
const saveReadable = (type: string, items: { snapshot_id: string; amount: number; zakat_category: string }[]) => {
    db.tables.asset_accounts = [{ id: 'x', portfolio_id: 'portfolio', type }];
    db.tables.asset_snapshots = [
        { id: 'old', account_id: 'x', statement_date: '2026-01-01' },
        { id: 'new', account_id: 'x', statement_date: '2026-02-01' },
    ];
    db.tables.asset_line_items = items.map((item, i) => ({ id: `id-${String(i).padStart(5, '0')}`, ...item }));
};
const imported = async () => {
    const [account] = await load();
    return mapLineItemsToFormData(account.lineItems, account.type);
};

it.each([
    ['credit', 'credit card', { creditCardBalance: 5000 }],
    ['credit', 'paypal', { creditCardBalance: 5000 }],
    ['loan', 'mortgage', {}],
    ['loan', 'student', {}],
    ['depository', 'checking', { checkingAccounts: 5000 }],
    ['depository', 'savings', { savingsAccounts: 5000 }],
    ['investment', 'brokerage', { passiveInvestmentsValue: 5000 }],
    ['investment', 'crypto exchange', { cryptoCurrency: 5000 }],
    ['investment', 'hsa', { hsaBalance: 5000 }],
    ['investment', '529', { educationSavings: 5000 }],
    ['investment', 'education savings account', { passiveInvestmentsValue: 5000 }],
])('imports the balance of a linked %s account (%s) as %o', async (type, subtype, expected) => {
    await link(type, subtype);
    await link(type, subtype); // Linking again does not add the account again
    const accounts = await load();
    expect(accounts).toHaveLength(1);
    const [account] = accounts;
    expect(mapLineItemsToFormData(account.lineItems, account.type)).toEqual(expected);
    if (type === 'loan') expect(savedAccountNotice(account.lineItems, 'USD', account.type)).toMatch(/monthly payment/);
});

it.each([['credit', { creditCardBalance: 5000 }], ['loan', {}]])('does not count a %s account that was saved as cash before', async (type, expected) => {
    saveReadable('OTHER', [{ snapshot_id: 'new', amount: 5000, zakat_category: 'OTHER' }]);
    db.tables.plaid_accounts = [{ id: 'p', asset_account_id: 'x', type }];
    expect(await imported()).toEqual(expected);
});

it.each([['529', { educationSavings: 5000 }], ['brokerage', { passiveInvestmentsValue: 5000 }]])('reads a linked %s account that was saved as a brokerage account before', async (subtype, expected) => {
    saveReadable('BROKERAGE', [{ snapshot_id: 'new', amount: 5000, zakat_category: 'INVESTMENT_STOCK' }]);
    db.tables.plaid_accounts = [{ id: 'p', asset_account_id: 'x', type: 'investment', subtype }];
    expect(await imported()).toEqual(expected);
});

it('moves a saved 529 plan out of investments when the person links it again', async () => {
    await link('investment', 'brokerage');
    await link('investment', '529');
    expect(await load()).toHaveLength(1);
    expect(await imported()).toEqual({ educationSavings: 5000 });
});

it('keeps other items that the person saved as cash', async () => {
    saveReadable('OTHER', [{ snapshot_id: 'new', amount: 40, zakat_category: 'OTHER' }]);
    expect(await imported()).toEqual({ cashOnHand: 40 });
});

it.each([120, 1000, 2500])('reads all %d holdings of the latest statement, although the server returns 1,000 at a time', async (count) => {
    db.maxRows = 1000;
    saveReadable('BROKERAGE', [
        ...Array.from({ length: count }, () => ({ snapshot_id: 'new', amount: 1, zakat_category: 'INVESTMENT_STOCK' })),
        { snapshot_id: 'old', amount: 999, zakat_category: 'INVESTMENT_STOCK' },
    ]);
    expect(await imported()).toEqual({ passiveInvestmentsValue: count });
});

it.each(['asset_line_items', 'asset_snapshots', 'plaid_accounts'])('imports nothing instead of part of an account when %s cannot be read', async (table) => {
    saveReadable('OTHER', [{ snapshot_id: 'new', amount: 40, zakat_category: 'OTHER' }]);
    db.failing.add(`select ${table}`);
    expect(await load()).toEqual([]);
});
