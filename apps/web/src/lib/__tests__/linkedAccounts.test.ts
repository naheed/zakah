// @vitest-environment node
/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { beforeEach, expect, it, vi } from 'vitest';
import { FakeDatabase, createClient, SERVICE_KEY } from '../../../tests/edge-functions/fakes/supabase';
import { runtime } from '../../../tests/edge-functions/fakes/runtime';
import type { AccountType } from '@/types/assets';

vi.mock('@/integrations/supabase/runtimeClient', () => ({
    supabase: { from: (table: string) => createClient('', SERVICE_KEY).from(table) },
}));

import { mapLineItemsToFormData, savedAccountNotice } from '../accountImportMapper';
import { persistPlaidDataWithUserKey, type PlaidAccountPayload } from '../plaidEncryptedPersistence';
import { latestLineItems } from '../savedAccounts';

let db: FakeDatabase;
beforeEach(() => { db = runtime.database = new FakeDatabase(); });

const link = async (type: string, subtype: string | null) => {
    const account: PlaidAccountPayload = {
        account_id: 'a', name: 'Linked', official_name: null, type, subtype, mask: '1', balance_current: 5000,
        balance_available: null, balance_iso_currency_code: 'USD', is_active_trader: false,
    };
    expect(await persistPlaidDataWithUserKey('item', [account], [], async () => 'encrypted', 'portfolio')).toEqual({ success: true });
    const saved = db.rows('asset_accounts')[0] as { id: string; type: AccountType };
    return { saved, items: await latestLineItems(saved) };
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
])('imports the balance of a linked %s account (%s) as %o', async (type, subtype, expected) => {
    const { saved, items } = await link(type, subtype);
    expect(mapLineItemsToFormData(items, saved.type)).toEqual(expected);
    if (type === 'loan') expect(savedAccountNotice(items, saved.type)).toMatch(/monthly payment/);
});

it.each([['credit', { creditCardBalance: 5000 }], ['loan', {}]])('does not count a %s account that was saved as cash before', async (type, expected) => {
    const { saved } = await link(type, null);
    for (const item of db.rows('asset_line_items')) Object.assign(item, { inferred_category: 'OTHER', zakat_category: 'OTHER' });
    expect(mapLineItemsToFormData(await latestLineItems(saved), saved.type)).toEqual(expected);
});

it('keeps other items that the person saved as cash', async () => {
    db.tables.asset_snapshots = [{ id: 's', account_id: 'x', statement_date: '2026-01-01' }];
    db.tables.asset_line_items = [{ id: 'i', snapshot_id: 's', amount: 40, zakat_category: 'OTHER' }];
    expect(mapLineItemsToFormData(await latestLineItems({ id: 'x', type: 'OTHER' }), 'OTHER')).toEqual({ cashOnHand: 40 });
});

it('reads all the holdings of the latest statement, however many there are', async () => {
    db.tables.asset_snapshots = [
        { id: 'old', account_id: 'x', statement_date: '2026-01-01' },
        { id: 'new', account_id: 'x', statement_date: '2026-02-01' },
    ];
    db.tables.asset_line_items = Array.from({ length: 120 }, (_, i) => ({ id: `${i}`, snapshot_id: 'new', amount: 1, zakat_category: 'INVESTMENT_STOCK' }));
    db.tables.asset_line_items.push({ id: 'o', snapshot_id: 'old', amount: 999, zakat_category: 'INVESTMENT_STOCK' });
    expect(mapLineItemsToFormData(await latestLineItems({ id: 'x', type: 'BROKERAGE' }), 'BROKERAGE')).toEqual({ passiveInvestmentsValue: 120 });
});

it('reports a failed read instead of importing part of an account', async () => {
    db.tables.asset_snapshots = [{ id: 's', account_id: 'x', statement_date: '2026-01-01' }];
    db.failing.add('select asset_line_items');
    await expect(latestLineItems({ id: 'x', type: 'BROKERAGE' })).rejects.toBeTruthy();
});
