// AGPL-3.0-or-later
import { financialFields } from '../tools/financial_input.js';
import type { SessionAssetType } from './store.js';

/** What each guided category means. Anything else needs a calculate_zakat field of its own. */
export const SESSION_CATEGORIES: Record<SessionAssetType, string> = {
    cash: 'Cash and bank balances',
    gold: 'Investment gold (coins, bars) in USD, not jewelry',
    silver: 'Investment silver in USD, not jewelry',
    stocks: 'Stocks and funds held long term, not active trades',
    retirement: 'One combined vested retirement balance',
    loans: 'Debts due now, such as credit cards',
};

/**
 * Every other calculate_zakat amount, with the guided category it may already be counted in.
 * The type makes a new financial field fail to compile until someone decides where it belongs.
 */
type InSession = 'cash' | 'gold_value' | 'silver_value' | 'stocks' | 'retirement_total' | 'loans';
type NotAnAmount = 'over_59_half' | 'first_retirement_access_year';
export type OutsideField = Exclude<keyof typeof financialFields, InSession | NotAnAmount>;

const MAY_OVERLAP: Record<OutsideField, SessionAssetType | null> = {
    gold_grams: 'gold',
    gold_jewelry: 'gold',
    silver_grams: 'silver',
    silver_jewelry: 'silver',
    crypto: null,
    crypto_trading: null,
    staked_assets: null,
    staked_rewards: null,
    liquidity_pool: null,
    active_trading: 'stocks',
    reits: 'stocks',
    dividends: 'cash',
    roth_ira_contributions: 'retirement',
    roth_ira_earnings: 'retirement',
    traditional_ira: 'retirement',
    four_oh_one_k: 'retirement',
    hsa_balance: null,
    revocable_trust: null,
    irrevocable_trust: null,
    real_estate_for_sale: null,
    land_banking: null,
    rental_income: 'cash',
    business_cash: 'cash',
    business_inventory: null,
    illiquid_assets: null,
    livestock: null,
    good_debt_owed: null,
    bad_debt_recovered: 'cash',
    unpaid_bills: 'loans',
    monthly_mortgage: 'loans',
    student_loans: 'loans',
    property_tax: 'loans',
    living_expenses: null,
};

export const OUTSIDE_FIELDS = Object.keys(MAY_OVERLAP) as [OutsideField, ...OutsideField[]];
export const isOutside = (type: string): type is OutsideField => Object.hasOwn(MAY_OVERLAP, type);

/** Names nonzero guided balances that may already include an outside amount. */
export function possibleOverlaps(
    balances: Record<SessionAssetType, number>,
    outside: Partial<Record<OutsideField, number>>,
) {
    const overlaps = new Map<SessionAssetType, OutsideField[]>();
    for (const field of Object.keys(outside) as OutsideField[]) {
        const category = MAY_OVERLAP[field];
        if (category && balances[category] > 0) overlaps.set(category, [...overlaps.get(category) ?? [], field]);
    }
    return [...overlaps].map(([category, fields]) => ({ category, fields }));
}
