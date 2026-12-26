// @vitest-environment node
/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { beforeEach, expect, it, vi } from 'vitest';
import { FakeDatabase, SERVICE_KEY, createClient } from '../../../tests/edge-functions/fakes/supabase';
import { runtime } from '../../../tests/edge-functions/fakes/runtime';

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/integrations/supabase/runtimeClient', () => ({
    supabase: { from: (table: string) => createClient('', SERVICE_KEY).from(table) },
}));

import { persistPlaidData, plaidSecurityToCategory } from '../plaidEncryptedPersistence';
import { generateDEK } from '../CryptoService';
import { openRow, type SavedTable } from '../../../supabase/functions/_shared/savedData';

const account = {
    account_id: 'acc-1', name: 'Everyday', official_name: null, type: 'depository', subtype: 'checking', mask: '4417',
    balance_current: 1500.5, balance_available: 1400, balance_iso_currency_code: 'USD', is_active_trader: false,
};
const brokerage = { ...account, account_id: 'acc-2', name: 'Trading', type: 'investment', subtype: 'brokerage', mask: '9001', balance_current: 1010.25 };
const holding = {
    account_id: 'acc-2', security_id: 'sec-1', name: 'World fund', ticker_symbol: 'VTWAX', security_type: 'etf', quantity: 10, cost_basis: 900.5,
    institution_price: 101.025, institution_value: 1010.25, iso_currency_code: 'USD', institution_price_as_of: '2026-03-01',
};
let db: FakeDatabase;
let key: CryptoKey;
beforeEach(async () => {
    db = runtime.database = new FakeDatabase();
    db.rows('plaid_items').push({ id: 'item', user_id: 'me', item_id: 'plaid-1', status: 'ACTIVE' });
    key = await generateDEK();
    vi.spyOn(console, 'error').mockImplementation(() => {});
});
const connect = () => persistPlaidData('item', [account, brokerage], [holding], key, 'portfolio', { name: 'First Bank', institution_id: 'ins_1' });
const opened = (table: SavedTable) => Promise.all(db.rows(table).map(row => openRow(table, row, key)));

it('saves a connected bank so that nothing can be read, and everything comes back with the key', async () => {
    expect(await connect()).toEqual({ success: true });
    // Short values only as a whole value, because random ids and encrypted text can contain them
    expect(JSON.stringify(db.tables)).not.toMatch(/First Bank|ins_1|Everyday|Trading|900\.5|101\.025|World fund|VTWAX|depository|checking|brokerage|CHECKING|STOCK|2026-03-01|[:"](4417|9001|1500|1400|1010|etf)\b/);

    expect(await opened('plaid_items')).toEqual([expect.objectContaining({ institution_name: 'First Bank', institution_id: 'ins_1', status: 'ACTIVE' })]);
    expect(await opened('plaid_accounts')).toEqual([expect.objectContaining(account), expect.objectContaining(brokerage)]);
    const { account_id: _id, institution_price_as_of, ...values } = holding;
    expect(await opened('plaid_holdings')).toEqual([expect.objectContaining({ ...values, price_as_of: institution_price_as_of })]);
    expect(await opened('asset_accounts')).toEqual([
        expect.objectContaining({ institution_name: 'First Bank', name: 'Everyday', type: 'CHECKING', mask: '4417' }),
        expect.objectContaining({ institution_name: 'First Bank', name: 'Trading', mask: '9001' }),
    ]);
    expect((await opened('asset_snapshots')).map(row => row.total_value)).toEqual([1500.5, 1010.25]);
    expect(await opened('asset_line_items')).toEqual([
        expect.objectContaining({ description: 'Everyday Balance', amount: 1500.5, zakat_category: 'CASH_CHECKING' }),
        expect.objectContaining({ description: 'World fund', amount: 1010.25, zakat_category: 'INVESTMENT_STOCK' }),
    ]);
});

it.each(['update plaid_items', 'insert plaid_accounts'])('reports a failure to %s', async (step) => {
    db.failing.add(step);
    expect((await connect()).success).toBe(false);
});

it.each([
    ['fixed income', 'US Treasury 4.25% 2034', 'INVESTMENT_BOND'],
    ['etf', 'Vanguard Total Bond Market ETF', 'INVESTMENT_BOND'],
    ['mutual fund', 'Fidelity US Bond Index Fund', 'INVESTMENT_BOND'],
    ['etf', 'iShares 20+ Year Treasury Bond ETF', 'INVESTMENT_BOND'],
    ['etf', 'SPDR Gold Shares', 'COMMODITY_GOLD'],
    ['etf', 'iShares Silver Trust', 'COMMODITY_SILVER'],
    ['etf', 'VanEck Gold Miners ETF', 'INVESTMENT_STOCK'],
    ['etf', 'Goldman Sachs Physical Assets Trust', 'INVESTMENT_STOCK'],
    ['etf', 'SP Funds Dow Jones Global Sukuk ETF', 'INVESTMENT_STOCK'],
    ['mutual fund', 'Franklin Gold and Precious Metals Fund', 'INVESTMENT_MUTUAL_FUND'],
    ['mutual fund', 'Vanguard Balanced Stock and Bond Fund', 'INVESTMENT_MUTUAL_FUND'],
    ['etf', null, 'INVESTMENT_STOCK'],
])('puts a linked %s named %s in %s', (type, name, category) => {
    expect(plaidSecurityToCategory(type, name)).toBe(category);
});
