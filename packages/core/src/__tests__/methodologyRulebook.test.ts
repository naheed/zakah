import { describe, expect, it } from 'vitest';
import { calculateZakat, defaultFormData } from '../zakatCalculations';
import { FUND_TYPES, ZAKAT_PRESETS } from '../config';
import type { EnhancedAssetBreakdown, Madhab, ZakatCalculationResult, ZakatFormData } from '../zakatTypes';
import {
    ALL_CATEGORIES_ON, ASSET_FIELDS, ASSET_SHARES, CATEGORY_FLAGS, DEFAULT_NISAB, FUND_SHARES, LIABILITY_FIELDS,
    LIABILITY_MULTIPLIERS, MADHABS, NEVER_COUNTED, NISAB_GRAMS, NOT_MONEY, GOLD_ALONE_USES_GOLD, expectedZakat,
} from './methodologyRulebook';

const SILVER = 40;
const GOLD = 3600;

const run = (data: Partial<ZakatFormData>) => calculateZakat({ ...defaultFormData, ...ALL_CATEGORIES_ON, ...data }, SILVER, GOLD);

const ASSET_GROUPS = [
    'liquidAssets', 'preciousMetals', 'crypto', 'investments', 'retirement',
    'trusts', 'realEstate', 'business', 'debtOwedToYou', 'illiquidAssets',
] as const satisfies readonly (keyof EnhancedAssetBreakdown)[];

/** The itemized report has to add up to the totals it sits under. */
function expectBreakdownToMatch(result: ZakatCalculationResult) {
    const { enhancedBreakdown: breakdown, assetBreakdown } = result;
    const itemized = ASSET_GROUPS.reduce((sum, key) => sum + breakdown[key].zakatableAmount, 0);
    expect(itemized).toBeCloseTo(result.totalAssets, 4);
    expect(breakdown.liabilities.total).toBeCloseTo(result.totalLiabilities, 4);
    const { exemptAssets, ...counted } = assetBreakdown;
    expect(Object.values(counted).reduce((a, b) => a + b, 0)).toBeCloseTo(result.totalAssets, 4);
}

it('covers every methodology and every number on the form', () => {
    expect([...MADHABS].sort()).toEqual(Object.keys(ZAKAT_PRESETS).sort());
    const numbers = Object.entries(defaultFormData).filter(([, v]) => typeof v === 'number').map(([k]) => k);
    expect([...ASSET_FIELDS, ...LIABILITY_FIELDS, ...NEVER_COUNTED, ...NOT_MONEY].sort()).toEqual(numbers.sort());
});

describe.each(MADHABS)('%s', (madhab) => {
    const goldNisab = (NISAB_GRAMS[madhab][0] / 31.1035) * GOLD;
    const silverNisab = (NISAB_GRAMS[madhab][1] / 31.1035) * SILVER;

    describe.each([false, true])('over 59½: %s', (over59Half) => {
        it.each(ASSET_FIELDS)('counts the right share of %s', (field) => {
            // Cash keeps the total above nisab, whichever standard applies
            const amounts = field === 'cashOnHand' ? { cashOnHand: 110_000 } : { cashOnHand: 100_000, [field]: 10_000 };
            const result = run({ madhab, isOver59Half: over59Half, ...amounts });
            expect(result.totalAssets).toBeCloseTo(100_000 + 10_000 * ASSET_SHARES[field][over59Half ? 1 : 0][madhab], 4);
            expect(result.zakatDue).toBeCloseTo(expectedZakat(madhab, amounts, { over59Half }).zakatDue, 4);
            expectBreakdownToMatch(result);
        });
    });

    it.each(FUND_TYPES)('counts the right share of a long-term %s fund', (type) => {
        const result = run({ madhab, cashOnHand: 100_000, investmentFunds: { [type]: 10_000 } });
        expect(result.totalAssets).toBeCloseTo(100_000 + 10_000 * FUND_SHARES[type][madhab], 4);
        expectBreakdownToMatch(result);
    });

    it.each(LIABILITY_FIELDS)('deducts the right amount for %s', (field) => {
        const result = run({ madhab, cashOnHand: 100_000, [field]: 1_000 });
        const deduction = 1_000 * LIABILITY_MULTIPLIERS[field][madhab];
        expect(result.totalLiabilities).toBeCloseTo(deduction, 4);
        expect(result.zakatDue).toBeCloseTo((100_000 - deduction) * 0.025, 4);
        expectBreakdownToMatch(result);
    });

    it.each(NEVER_COUNTED)('never counts %s', (field) => {
        const result = run({ madhab, cashOnHand: 100_000, [field]: 10_000 });
        expect(result.zakatDue).toBeCloseTo(2_500, 4);
        expectBreakdownToMatch(result);
    });

    it.each(Object.entries(CATEGORY_FLAGS))('ignores amounts until %s is on', (flag, fields) => {
        const amounts = Object.fromEntries(fields.map((field) => [field, 10_000]));
        const result = run({ madhab, cashOnHand: 100_000, ...amounts, [flag]: false });
        expect(result.zakatDue).toBeCloseTo(2_500, 4);
        expectBreakdownToMatch(result);
    });

    it('starts Zakat exactly at nisab, on its own default standard', () => {
        const nisab = DEFAULT_NISAB[madhab] === 'gold' ? goldNisab : silverNisab;
        const at = (cashOnHand: number) => run({ madhab, cashOnHand, nisabStandard: '' as never });
        expect(at(1).nisab).toBeCloseTo(nisab, 6);
        expect(at(at(1).nisab).zakatDue).toBeCloseTo(nisab * 0.025, 6);
        expect(at(nisab - 0.01).zakatDue).toBe(0);
        // The user's own choice wins over the methodology's default
        expect(run({ madhab, nisabStandard: 'gold' }).nisab).toBeCloseTo(goldNisab, 6);
        expect(run({ madhab, nisabStandard: 'silver' }).nisab).toBeCloseTo(silverNisab, 6);
    });

    it('measures gold on its own by its own rule, and a mix by the default standard', () => {
        const standard = DEFAULT_NISAB[madhab];
        const alone = GOLD_ALONE_USES_GOLD.includes(madhab) ? 'gold' : standard;
        const at = (data: Partial<ZakatFormData>) => run({ madhab, nisabStandard: standard, ...data });
        const nisabOf = { gold: goldNisab, silver: silverNisab };

        const gold = at({ goldInvestmentValue: 5_000 });
        expect(gold).toMatchObject({ nisabStandard: alone, isAboveNisab: alone === 'silver' });
        expect(gold.nisab).toBeCloseTo(nisabOf[alone], 6);
        expect(at({ goldInvestmentValue: goldNisab }).zakatDue).toBeCloseTo(goldNisab * 0.025, 4);
        // A fund that holds gold is gold too, alone or beside bullion. Another kind of fund makes it a mix
        expect(at({ hasPreciousMetals: false, investmentFunds: { gold: 5_000 } }).nisabStandard).toBe(alone);
        expect(at({ goldInvestmentValue: 5_000, investmentFunds: { gold: 5_000 } }).nisabStandard).toBe(alone);
        expect(at({ goldInvestmentValue: 5_000, investmentFunds: { gold: 5_000, fixed_income: 1 } }).nisabStandard).toBe(standard);
        // Debts and assets that don't count leave gold on its own
        expect(at({ goldInvestmentValue: 5_000, creditCardBalance: 100 }).nisabStandard).toBe(alone);
        // Anything else that counts makes it a mix
        for (const other of ['cashOnHand', 'silverInvestmentValue', 'cryptoCurrency'] as const) {
            expect(at({ goldInvestmentValue: 5_000, [other]: 1 }).nisabStandard).toBe(standard);
        }
        // Someone who chose the other standard keeps it
        const other = standard === 'gold' ? 'silver' : 'gold';
        expect(at({ goldInvestmentValue: 5_000, nisabStandard: other }).nisabStandard).toBe(other);
        expect(at({}).nisabStandard).toBe(standard);
    });

    it('uses the solar rate, except on income with its own rate', () => {
        const amounts = { cashOnHand: 100_000, rentalPropertyIncome: 10_000 };
        const result = run({ madhab, calendarType: 'solar', ...amounts });
        expect(result.zakatDue).toBeCloseTo(expectedZakat(madhab, amounts, { solar: true }).zakatDue, 4);
    });

    it('takes haram dividends out before counting the rest', () => {
        const result = run({ madhab, cashOnHand: 100_000, dividends: 1_000, dividendPurificationPercent: 5, interestEarned: 40 });
        expect(result.totalAssets).toBeCloseTo(100_950, 4);
        expect(result.dividendsToPurify).toBeCloseTo(50, 4);
        expect(result.interestToPurify).toBe(40);
        expectBreakdownToMatch(result);
    });

    it('respects plan limits on early withdrawal only where access matters', () => {
        const share = (data: Partial<ZakatFormData>) => run({ madhab, fourOhOneKVestedBalance: 10_000, ...data }).totalAssets / 10_000;
        const netAccessible = !['bradford', 'hanafi', 'shafii', 'tahir_anwar', 'uk_nzf', 'nzf_australia'].includes(madhab);
        const normal = ASSET_SHARES.fourOhOneKVestedBalance[0][madhab];
        expect(share({ retirementWithdrawalAllowed: false })).toBeCloseTo(netAccessible ? 0 : normal, 6);
        expect(share({ retirementWithdrawalLimit: 0.5 })).toBeCloseTo(netAccessible ? normal / 2 : normal, 6);
        expect(share({ estimatedTaxRate: 0.4 })).toBeCloseTo(netAccessible ? 0.5 : normal, 6);
    });

    it('leaves an irrevocable trust out until it is accessible', () => {
        const result = run({ madhab, cashOnHand: 100_000, irrevocableTrustValue: 10_000, irrevocableTrustAccessible: false });
        expect(result.zakatDue).toBeCloseTo(2_500, 4);
        expect(result.enhancedBreakdown.exempt.total).toBe(10_000);
    });

    it('agrees with the rulebook on 150 mixed portfolios', () => {
        const random = seededRandom(madhab);
        for (let i = 0; i < 150; i++) {
            const amounts: Record<string, number> = {};
            for (const field of ASSET_FIELDS) if (random() < 0.3) amounts[field] = Math.round(random() * 5_000_000) / 100;
            for (const field of LIABILITY_FIELDS) if (random() < 0.3) amounts[field] = Math.round(random() * 500_000) / 100;
            const over59Half = random() < 0.5;
            const solar = random() < 0.3;
            const nisabStandard = random() < 0.5 ? 'gold' : 'silver';
            const expected = expectedZakat(madhab, amounts, { over59Half, solar, nisab: nisabStandard === 'gold' ? goldNisab : silverNisab });
            const result = run({ madhab, isOver59Half: over59Half, calendarType: solar ? 'solar' : 'lunar', nisabStandard, ...amounts });
            const context = JSON.stringify({ amounts, over59Half, solar, nisabStandard });
            expect(result.totalAssets, context).toBeCloseTo(expected.assets, 4);
            expect(result.totalLiabilities, context).toBeCloseTo(expected.liabilities, 4);
            expect(result.netZakatableWealth, context).toBeCloseTo(expected.net, 4);
            expect(result.zakatDue, context).toBeCloseTo(expected.zakatDue, 4);
            expectBreakdownToMatch(result);
        }
    });
});

describe('a bad debt that is repaid after five years', () => {
    /** Shafi'i, and Hanbali by the view that Al-Insaf calls the correct one of the school */
    const PAST_YEARS: Madhab[] = ['shafii', 'hanbali'];
    // The Shafi'i example in https://islamqa.org/shafii/qibla-shafii/33536/ : 250, then 243.75, and so on
    const repaid = { cashOnHand: 100_000, badDebtRecovered: 10_000, badDebtYears: 5 };
    const allYears = 250 + 243.75 + 237.65625 + 231.71484375 + 225.92197265625;

    it.each(MADHABS)('is due for the right years in %s', (madhab) => {
        const result = run({ madhab, ...repaid });
        expect(result.totalAssets).toBeCloseTo(110_000, 4);
        expect(result.zakatDue).toBeCloseTo(2_500 + (PAST_YEARS.includes(madhab) ? allYears : 250), 6);
        expect(result.pastYears).toEqual(PAST_YEARS.includes(madhab) ? { years: 4, zakat: expect.closeTo(allYears - 250, 6) } : undefined);
        expectBreakdownToMatch(result);
    });

    it('stops at the year that starts below nisab', () => {
        const nisab = run({ madhab: 'shafii' }).nisab;
        const owed = (badDebtRecovered: number, cashOnHand = 0) => run({ madhab: 'shafii', badDebtRecovered, cashOnHand, badDebtYears: 5 });
        expect(owed(nisab)).toMatchObject({ zakatDue: expect.closeTo(nisab * 0.025, 6) });
        expect(owed(nisab).pastYears).toBeUndefined();
        const twoYears = nisab / 0.975 + 1;
        expect(owed(twoYears).pastYears).toEqual({ years: 1, zakat: expect.closeTo(twoYears * 0.975 * 0.025, 6) });
        // Other wealth counts towards the nisab too
        expect(owed(1_000, nisab * 2).pastYears?.years).toBe(4);
    });

    it('is due once when no earlier years apply', () => {
        for (const data of [{ badDebtYears: undefined }, { badDebtYears: 1 }, { badDebtYears: 0 }, { badDebtYears: 1.9 }]) {
            expect(run({ madhab: 'shafii', ...repaid, ...data }).zakatDue).toBeCloseTo(2_750, 6);
        }
        expect(run({ madhab: 'shafii', ...repaid, hasDebtOwedToYou: false }).zakatDue).toBeCloseTo(2_500, 6);
        expect(run({ madhab: 'shafii', badDebtRecovered: 100, badDebtYears: 5 }).zakatDue).toBe(0);
    });
});

/** The same portfolios on every run, so a failure can be reproduced. */
function seededRandom(seed: Madhab) {
    let state = [...seed].reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619), 2166136261) >>> 0;
    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
