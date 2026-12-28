/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { expect, it, vi } from 'vitest';
import { toDay } from '@zakatflow/core';

vi.mock('@/integrations/supabase/runtimeClient', () => ({ supabase: {} }));
import { plaidSecurityToCategory, toStatements } from '../linkedStatements';

const account = {
    account_id: 'acc-1', name: 'Everyday', official_name: null, type: 'depository', subtype: 'checking', mask: '4417',
    balance_current: 1500.5, balance_available: 1400, balance_iso_currency_code: 'USD', is_active_trader: false,
};
const brokerage = { ...account, account_id: 'acc-2', name: 'Trading', type: 'investment', subtype: 'brokerage', mask: '9001', balance_current: 1010.25 };
const holding = {
    account_id: 'acc-2', security_id: 'sec-1', name: 'World fund', ticker_symbol: 'VTWAX', security_type: 'etf', quantity: 10, cost_basis: 900.5,
    institution_price: 101.025, institution_value: 1010.25, iso_currency_code: 'USD', institution_price_as_of: '2026-03-01',
};

it('makes one statement for each account, with its balance or its holdings', () => {
    expect(toStatements([account, brokerage], [holding], 'First Bank')).toEqual([
        expect.objectContaining({ institutionName: 'First Bank', accountName: 'Everyday', accountId: '4417', accountType: 'CHECKING', documentDate: toDay(), extractedData: { checkingAccounts: 1500.5 } }),
        expect.objectContaining({ accountName: 'Trading', accountId: '9001', accountType: 'BROKERAGE', lineItems: [{ description: 'World fund', amount: 1010.25, inferredCategory: 'INVESTMENT_STOCK' }], extractedData: { passiveInvestmentsValue: 1010.25 } }),
    ]);
});

it('counts everything inside a retirement account towards that account', () => {
    const [ira] = toStatements([{ ...brokerage, subtype: 'roth' }], [holding, { ...holding, security_type: 'cash', institution_value: 5 }]);
    expect(ira.extractedData).toEqual({ rothIRAContributions: 1015.25 });
});

it('counts everything inside a 529 plan towards that plan', () => {
    const [plan] = toStatements([{ ...brokerage, subtype: '529' }], [holding, { ...holding, security_type: 'cash', institution_value: 5 }]);
    expect(plan).toMatchObject({ accountType: 'EDUCATION_529', extractedData: { educationSavings: 1015.25 } });
});

it('makes no amount of an empty account', () => {
    expect(toStatements([{ ...account, balance_current: null }], [])[0]).toMatchObject({ lineItems: [], extractedData: {} });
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
