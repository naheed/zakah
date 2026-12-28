import { describe, expect, it } from 'vitest';
import { calculateRetirementAccessible, calculateZakat, defaultFormData } from '../zakatCalculations';
import { calculateLiabilityDeductions } from '../calculators/liabilities';
import { DEFAULT_CONFIG } from '../config';
import type { ZakatMethodologyConfig } from '../config/types';
import type { AssetItem, EnhancedAssetBreakdown, ZakatFormData } from '../zakatTypes';
import { ALL_CATEGORIES_ON, ASSET_FIELDS, ASSET_SHARES, MADHABS, type AssetField } from './methodologyRulebook';

/** The itemized report: which line each form field appears on, written out by hand. */
const LINES: Record<Exclude<keyof EnhancedAssetBreakdown, 'liabilities' | 'exempt'>, Partial<Record<AssetField, string>>> = {
    liquidAssets: {
        checkingAccounts: 'Checking Accounts', savingsAccounts: 'Savings Accounts', cashOnHand: 'Cash on Hand',
        digitalWallets: 'Digital Wallets', foreignCurrency: 'Foreign Currency',
    },
    preciousMetals: {
        goldInvestmentValue: 'Gold Investment', goldJewelryValue: 'Gold Jewelry',
        silverInvestmentValue: 'Silver Investment', silverJewelryValue: 'Silver Jewelry',
    },
    crypto: {
        cryptoCurrency: 'Bitcoin/Ethereum', cryptoTrading: 'Trading Altcoins', stakedAssets: 'Staked Assets',
        stakedRewardsVested: 'Staking Rewards', liquidityPoolValue: 'Liquidity Pools',
    },
    investments: {
        activeInvestments: 'Active Investments', passiveInvestmentsValue: 'Passive Investments',
        dividends: 'Dividends', reitsValue: 'REITs (Equity)',
    },
    retirement: {
        rothIRAContributions: 'Roth IRA Contributions', rothIRAEarnings: 'Roth IRA Earnings', fourOhOneKVestedBalance: '401(k) Vested',
        traditionalIRABalance: 'Traditional IRA', iraWithdrawals: 'IRA Withdrawals', esaWithdrawals: 'ESA Withdrawals',
        fiveTwentyNineWithdrawals: '529 Withdrawals', hsaBalance: 'HSA Balance', educationSavings: '529 Plan',
    },
    trusts: { revocableTrustValue: 'Revocable Trust', irrevocableTrustValue: 'Irrevocable Trust (Accessible)' },
    realEstate: {
        realEstateForSale: 'Property for Sale (Flipping)', landBankingValue: 'Land Banking / Appreciation', rentalPropertyIncome: 'Rental Income',
    },
    business: { businessCashAndReceivables: 'Cash & Receivables', businessInventory: 'Inventory' },
    debtOwedToYou: { goodDebtOwedToYou: 'Collectible Loans', badDebtRecovered: 'Recovered Bad Debt' },
    illiquidAssets: { illiquidAssetsValue: 'Illiquid Assets', livestockValue: 'Livestock' },
};
const GROUPS = Object.keys(LINES) as (keyof typeof LINES)[];

/** A different amount in every field, so that two swapped lines can't cancel out. */
const AMOUNTS = Object.fromEntries(ASSET_FIELDS.map((field, i) => [field, 1_000 + i * 137])) as Record<AssetField, number>;
const FULL: ZakatFormData = { ...defaultFormData, ...ALL_CATEGORIES_ON, ...AMOUNTS };

function expectLines(breakdown: EnhancedAssetBreakdown, net: number, shareOf: (field: AssetField) => number, unassessed: AssetItem[] = []) {
    for (const group of GROUPS) {
        const lines = (Object.entries(LINES[group]) as [AssetField, string][]).filter(([, name]) => !unassessed.some(item => item.name === name));
        const { items, total, zakatableAmount, zakatablePercent, percentOfNetZakatable } = breakdown[group];
        expect(items.map(item => item.name), group).toEqual(lines.map(([, name]) => name));
        let gross = 0, counted = 0;
        lines.forEach(([field], i) => {
            const share = shareOf(field);
            expect(items[i].value, field).toBe(AMOUNTS[field]);
            expect(items[i].zakatableAmount, field).toBeCloseTo(AMOUNTS[field] * share, 6);
            expect(items[i].zakatablePercent, field).toBeCloseTo(share, 6);
            gross += AMOUNTS[field];
            counted += AMOUNTS[field] * share;
        });
        expect(total, group).toBeCloseTo(gross, 6);
        expect(zakatableAmount, group).toBeCloseTo(counted, 6);
        expect(zakatablePercent, group).toBeCloseTo(counted / gross, 6);
        expect(percentOfNetZakatable, group).toBeCloseTo(counted / net, 6);
    }
}

it('has a line for every asset on the form', () => {
    expect(GROUPS.flatMap(group => Object.keys(LINES[group])).sort()).toEqual([...ASSET_FIELDS].sort());
});

describe.each(MADHABS)('the itemized report for %s', (madhab) => {
    it.each([false, true])('shows every asset at its own share, over 59½: %s', (over59Half) => {
        const result = calculateZakat({ ...FULL, madhab, isOver59Half: over59Half });
        expectLines(result.enhancedBreakdown, result.netZakatableWealth, field => ASSET_SHARES[field][over59Half ? 1 : 0][madhab], result.unassessedAssets);
        expect(result.unassessedAssets?.map(({ name }) => name)).toEqual(['uk_nzf', 'nzf_australia'].includes(madhab) ? ['529 Plan'] : undefined);
        expect(result.enhancedBreakdown.exempt.items).toEqual([]);
    });

    it('is empty for an empty form', () => {
        const { enhancedBreakdown } = calculateZakat({ ...defaultFormData, ...ALL_CATEGORIES_ON, madhab });
        for (const group of GROUPS) {
            expect(enhancedBreakdown[group], group).toMatchObject({ items: [], total: 0, zakatableAmount: 0, percentOfNetZakatable: 0 });
            expect(enhancedBreakdown[group].zakatablePercent, group).toBe(group === 'retirement' ? 0 : 1);
        }
        expect(enhancedBreakdown.exempt.items).toEqual([]);
        expect(enhancedBreakdown.liabilities.items).toEqual([]);
    });

    it('lists what is exempt with its amount', () => {
        const exempt = (data: Partial<ZakatFormData>) => calculateZakat({ ...defaultFormData, ...data, madhab }).enhancedBreakdown.exempt;
        const trust = { hasTrusts: true, irrevocableTrustAccessible: false, irrevocableTrustValue: 700 };
        expect(exempt({ fourOhOneKUnvestedMatch: 500, clatValue: 600, ...trust })).toMatchObject({
            total: 1_800, items: [{ name: '401(k) Unvested', value: 500 }, { name: 'CLAT', value: 600 }, { name: 'Irrevocable Trust', value: 700 }],
        });
        expect(exempt({ ...trust, hasTrusts: false }).items).toEqual([]);
        expect(exempt({ ...trust, irrevocableTrustAccessible: true }).items).toEqual([]);
        expect(exempt({ ...trust, irrevocableTrustValue: 0 }).items).toEqual([]);
    });
});

/** Most published rates are 100%, which hides a rate that is ignored or applied the wrong way. */
describe('a methodology with a different rate for everything', () => {
    const { assets } = DEFAULT_CONFIG;
    const config: ZakatMethodologyConfig = {
        ...DEFAULT_CONFIG,
        assets: {
            ...assets,
            cash: { ...assets.cash, rate: 0.91 },
            precious_metals: { ...assets.precious_metals, investment_gold_rate: 0.82, investment_silver_rate: 0.83, jewelry: { ...assets.precious_metals.jewelry, rate: 0.84 } },
            crypto: { ...assets.crypto, currency_rate: 0.71, trading_rate: 0.72, liquidity_pool_rate: 0.73, staking: { ...assets.crypto.staking, principal_rate: 0.74, rewards_rate: 0.75 } },
            investments: { ...assets.investments, active_trading_rate: 0.61, passive_investments: { ...assets.investments.passive_investments, rate: 0.62 }, reits_rate: 0.63 },
            retirement: { ...assets.retirement, zakatability: 'net_accessible', pension_vested_rate: 0.5, roth_contributions_rate: 0.52 },
            education_savings: { ...assets.education_savings!, zakatability: 'full' },
            trusts: { ...assets.trusts, revocable_rate: 0.41, irrevocable_rate: 0.42 },
            real_estate: { ...assets.real_estate, for_sale: { ...assets.real_estate.for_sale, rate: 0.43 }, land_banking: { ...assets.real_estate.land_banking, zakatable: true, rate: 0.44 } },
            business: { ...assets.business, cash_receivables_rate: 0.31, inventory_rate: 0.32 },
            debts_owed_to_user: { ...assets.debts_owed_to_user, good_debt_rate: 0.33, bad_debt_on_recovery: false, bad_debt_rate: 0.34 },
            illiquid_assets: { ...assets.illiquid_assets, rate: 0.35 },
        },
    };
    const retirement = 0.5 * (1 - 0.25 - 0.1);
    const SHARES: Record<AssetField, number> = {
        checkingAccounts: 0.91, savingsAccounts: 0.91, cashOnHand: 0.91, digitalWallets: 0.91, foreignCurrency: 0.91,
        goldInvestmentValue: 0.82, silverInvestmentValue: 0.83, goldJewelryValue: 0.84, silverJewelryValue: 0.84,
        cryptoCurrency: 0.71, cryptoTrading: 0.72, liquidityPoolValue: 0.73, stakedAssets: 0.74, stakedRewardsVested: 0.75,
        activeInvestments: 0.61, passiveInvestmentsValue: 0.62, reitsValue: 0.63, dividends: 1,
        rothIRAContributions: 0.52, rothIRAEarnings: retirement, traditionalIRABalance: retirement, fourOhOneKVestedBalance: retirement,
        iraWithdrawals: 1, esaWithdrawals: 1, fiveTwentyNineWithdrawals: 1, hsaBalance: 1, educationSavings: 1,
        revocableTrustValue: 0.41, irrevocableTrustValue: 0.42, realEstateForSale: 0.43, landBankingValue: 0.44, rentalPropertyIncome: 1,
        businessCashAndReceivables: 0.31, businessInventory: 0.32, goodDebtOwedToYou: 0.33, badDebtRecovered: 0.34,
        illiquidAssetsValue: 0.35, livestockValue: 0.35,
    };

    it('applies each rate to its own asset, in the total and in the report', () => {
        const result = calculateZakat(FULL, 40, 3600, config);
        expect(result.totalAssets).toBeCloseTo(ASSET_FIELDS.reduce((sum, field) => sum + AMOUNTS[field] * SHARES[field], 0), 6);
        expectLines(result.enhancedBreakdown, result.netZakatableWealth, field => SHARES[field]);
    });

    it('counts nothing that it calls exempt', () => {
        const exempt: ZakatMethodologyConfig = { ...config, assets: { ...config.assets,
            real_estate: { ...assets.real_estate, for_sale: { zakatable: false, rate: 1 }, land_banking: { zakatable: false, rate: 1 }, rental_property: { ...assets.real_estate.rental_property, income_zakatable: false } },
        } };
        const { realEstateForSale, landBankingValue, rentalPropertyIncome } = AMOUNTS;
        const data = { ...defaultFormData, hasRealEstate: true, cashOnHand: 1_000, realEstateForSale, landBankingValue, rentalPropertyIncome };
        const result = calculateZakat(data, 40, 3600, exempt);
        expect(result.totalAssets).toBeCloseTo(910, 6);
        expect(result.enhancedBreakdown.realEstate).toMatchObject({ zakatableAmount: 0, zakatablePercent: 0 });
        expect(result.enhancedBreakdown.realEstate.items.map(item => [item.zakatableAmount, item.zakatablePercent])).toEqual([[0, 0], [0, 0], [0, 0]]);
    });

    it('can count the whole retirement balance after 59½', () => {
        const rules: ZakatMethodologyConfig = { ...config, assets: { ...config.assets, retirement: { ...assets.retirement, post_threshold_method: 'full' } } };
        expect(calculateRetirementAccessible(10_000, 60, 0.25, rules)).toBe(10_000);
        expect(calculateRetirementAccessible(10_000, 59, 0.25, rules)).toBe(0);
        const net: ZakatMethodologyConfig = { ...rules, assets: { ...rules.assets, retirement: { ...assets.retirement, post_threshold_method: 'net_accessible' } } };
        expect(calculateRetirementAccessible(10_000, 60, 0.25, net)).toBe(7_500);
    });
});

describe('deductions without a rule for each debt', () => {
    const debts: ZakatFormData = {
        ...defaultFormData, hasTaxPayments: true, monthlyLivingExpenses: 100, insuranceExpenses: 200, creditCardBalance: 300, unpaidBills: 400,
        monthlyMortgage: 500, studentLoansDue: 600, propertyTax: 700, lateTaxPayments: 800,
    };
    const deductions = (method: ZakatMethodologyConfig['liabilities']['method'], deductible = true, data = debts) => {
        const { types: _types, ...personal_debt } = DEFAULT_CONFIG.liabilities.personal_debt;
        const liabilities = { ...DEFAULT_CONFIG.liabilities, method, personal_debt: { ...personal_debt, deductible } };
        return Object.fromEntries(calculateLiabilityDeductions(data, { ...DEFAULT_CONFIG, liabilities }).map(({ name, value }) => [name, value]));
    };
    const ONCE = { Insurance: 200, 'Credit Card': 300, 'Unpaid Bills': 400, 'Property Tax': 700, 'Late Taxes': 800 };

    it.each(['full_deduction', '12_month_rule'] as const)('takes 12 monthly payments under %s', (method) => {
        expect(deductions(method)).toEqual({ ...ONCE, 'Living Expenses': 1_200, Mortgage: 6_000, 'Student Loans': 7_200 });
    });
    it('takes one monthly payment when only current debts count', () => {
        expect(deductions('current_due_only')).toEqual({ ...ONCE, 'Living Expenses': 100, Mortgage: 500, 'Student Loans': 600 });
    });
    it('takes nothing when debts are not deductible', () => {
        expect(deductions('no_deduction')).toEqual({});
        expect(deductions('full_deduction', false)).toEqual({});
    });
    it('leaves out every kind of debt that a methodology excludes', () => {
        const none = Object.fromEntries(['living_expenses', 'insurance', 'credit_cards', 'unpaid_bills', 'housing', 'student_loans', 'taxes'].map(type => [type, 'none']));
        const personal_debt = { ...DEFAULT_CONFIG.liabilities.personal_debt, types: none } as ZakatMethodologyConfig['liabilities']['personal_debt'];
        expect(calculateLiabilityDeductions(debts, { ...DEFAULT_CONFIG, liabilities: { ...DEFAULT_CONFIG.liabilities, personal_debt } })).toEqual([]);
    });
    it('leaves out debts that were not entered', () => {
        expect(deductions('full_deduction', true, { ...defaultFormData, hasTaxPayments: true, creditCardBalance: 300 })).toEqual({ 'Credit Card': 300 });
    });
});

it('starts with every category switched off', () => {
    const on = Object.entries(defaultFormData).filter(([, value]) => value === true).map(([field]) => field);
    expect(on).toEqual(['retirementWithdrawalAllowed']);
});
