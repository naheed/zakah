// AGPL-3.0-or-later
import { financialFields } from '../tools/financial_input.js';
import type { SessionAssetType, ZakatSessionState } from './store.js';

/** What each basic category means. Everything else is a detailed entry under its own calculate_zakat field name. */
export const SESSION_CATEGORIES: Record<SessionAssetType, string> = {
    cash: 'Cash and bank balances',
    gold: 'Investment gold (coins, bars, funds that hold gold) by value, not jewelry',
    silver: 'Investment silver by value, not jewelry',
    stocks: 'Stocks and stock funds held long term, not active trades or bonds',
    retirement: 'One combined vested retirement balance',
    loans: 'Debts due now, such as credit cards',
};

type Basic = 'cash' | 'gold_value' | 'silver_value' | 'stocks' | 'retirement_total' | 'loans';
type NotAnAmount = 'currency' | 'over_59_half' | 'first_retirement_access_year' | 'gold_karat' | 'bad_debt_years' | 'plan_529_growth';
export type DetailField = Exclude<keyof typeof financialFields, Basic | NotAnAmount>;

/** Another way to enter a basic category. findConflict rejects both at once, so one replaces the other. */
const ALTERNATIVE_TO = {
    gold_grams: 'gold',
    silver_grams: 'silver',
    roth_ira_contributions: 'retirement',
    roth_ira_earnings: 'retirement',
    traditional_ira: 'retirement',
    four_oh_one_k: 'retirement',
    pension_equity: 'retirement',
    pension_shariah: 'retirement',
    pension_property: 'retirement',
    pension_mixed: 'retirement',
    pension_fixed_income: 'retirement',
} as const satisfies Partial<Record<DetailField, SessionAssetType>>;

/**
 * The basic category that may already include each remaining amount. Only the user knows, so both can count
 * once they say so. The type makes a new financial field fail to compile until someone decides where it belongs.
 */
const MAY_BE_INSIDE: Record<Exclude<DetailField, keyof typeof ALTERNATIVE_TO>, SessionAssetType | null> = {
    gold_jewelry: 'gold',
    silver_jewelry: 'silver',
    crypto: null,
    crypto_trading: null,
    staked_assets: null,
    staked_rewards: null,
    liquidity_pool: null,
    bonds: 'stocks',
    active_trading: 'stocks',
    reits: 'stocks',
    dividends: 'cash',
    hsa_balance: null,
    plan_529_balance: null,
    revocable_trust: null,
    irrevocable_trust: null,
    real_estate_for_sale: null,
    land_banking: null,
    rental_income: 'cash',
    business_cash: 'cash',
    business_service_receivables: null,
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

export const DETAIL_FIELDS = [...Object.keys(ALTERNATIVE_TO), ...Object.keys(MAY_BE_INSIDE)] as [DetailField, ...DetailField[]];
export const isDetail = (type: string): type is DetailField => (DETAIL_FIELDS as string[]).includes(type);
export const enteredDetails = (session: Pick<ZakatSessionState, 'details'>) => Object.keys(session.details) as DetailField[];

export const alternativeTo = (field: DetailField): SessionAssetType | undefined =>
    (ALTERNATIVE_TO as Partial<Record<DetailField, SessionAssetType>>)[field];
export const mayBeInside = (field: DetailField): SessionAssetType | null =>
    (MAY_BE_INSIDE as Partial<Record<DetailField, SessionAssetType | null>>)[field] ?? null;

/** Pairs that may be the same money, until the user says that they are separate. */
export function possibleOverlaps(session: Pick<ZakatSessionState, 'balances' | 'details' | 'separate'>) {
    const overlaps = new Map<SessionAssetType, DetailField[]>();
    for (const field of enteredDetails(session)) {
        const category = mayBeInside(field);
        if (category && session.balances[category] > 0 && !session.separate.includes(field)) {
            overlaps.set(category, [...overlaps.get(category) ?? [], field]);
        }
    }
    return [...overlaps].map(([category, fields]) => ({ category, fields }));
}
