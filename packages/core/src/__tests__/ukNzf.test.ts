import { describe, expect, it } from 'vitest';
import { ZAKAT_PRESETS, calculateZakat, defaultFormData, validateConfig } from '../index';
import type { ZakatFormData } from '../index';

// Prices only set the nisab here. They are low, so that every amount below is above it.
const run = (data: Partial<ZakatFormData>) =>
    calculateZakat({ ...defaultFormData, madhab: 'uk_nzf', nisabStandard: 'silver', ...data }, 20, 2000);
const counted = (data: Partial<ZakatFormData>) => run(data).totalAssets;

it('is a valid config that says NZF has not endorsed it', () => {
    const { meta } = ZAKAT_PRESETS.uk_nzf;
    expect(validateConfig(ZAKAT_PRESETS.uk_nzf)).toEqual({ isValid: true, errors: [] });
    expect(meta.name).toContain('based on');
    expect(meta.description).toContain('NZF has not reviewed or endorsed');
    expect(meta.author).toContain('not reviewed or endorsed by NZF');
});

// What https://calculate-ga3.nzf.org.uk counted for the same amounts on 25 December 2026.
// These are recorded by hand. If NZF changes its calculator, check them again.
describe('NZF\'s calculator', () => {
    it.each<[string, Partial<ZakatFormData>, number]>([
        ['long-term shares and shares to resell', { passiveInvestmentsValue: 10_000, activeInvestments: 10_000 }, 12_500],
        ['a stocks and shares ISA and a cash ISA', { investmentFunds: { equity: 10_000 }, savingsAccounts: 10_000 }, 12_500],
        ['an equity pension', { pensionFunds: { equity: 10_000 } }, 2_700],
        ['a Shariah pension', { pensionFunds: { shariah: 10_000 } }, 2_600],
        ['a property pension', { pensionFunds: { property: 10_000 } }, 1_500],
        ['a mixed pension', { pensionFunds: { mixed: 10_000 } }, 5_000],
        ['a bond pension', { pensionFunds: { fixed_income: 10_000 } }, 10_000],
        ['business cash and receivables', { hasBusiness: true, businessCashAndReceivables: 20_000 }, 20_000],
        ['a loan to someone and money due from a sale', { hasDebtOwedToYou: true, goodDebtOwedToYou: 20_000 }, 20_000],
    ])('counts the same for %s', (_, data, expected) => {
        const result = run(data);
        expect(result.totalAssets).toBeCloseTo(expected, 6);
        expect(result.zakatDue).toBeCloseTo(expected * 0.025, 6);
    });
});

describe('NZF\'s published guidance', () => {
    it('counts pensions the same at any age and tax rate', () => {
        const pension = { pensionFunds: { equity: 10_000 } };
        for (const extra of [{ isOver59Half: true }, { estimatedTaxRate: 0.45 }, { retirementWithdrawalAllowed: false }]) {
            expect(counted({ ...pension, ...extra })).toBeCloseTo(2_700, 6);
        }
    });

    it('counts jewelry', () => {
        expect(counted({ hasPreciousMetals: true, goldJewelryValue: 2_000, silverJewelryValue: 500 })).toBe(2_500);
    });

    it('leaves out receivables for services', () => {
        expect(counted({ hasBusiness: true, businessCashAndReceivables: 5_000, businessServiceReceivables: 3_000 })).toBe(5_000);
    });

    it('deducts 12 months of repayments, and bills that are due, but no upcoming living costs', () => {
        const debts = { monthlyMortgage: 500, studentLoansDue: 100, creditCardBalance: 300, unpaidBills: 200, monthlyLivingExpenses: 1_500 };
        expect(run({ checkingAccounts: 50_000, ...debts }).totalLiabilities).toBe(12 * 500 + 12 * 100 + 300 + 200);
    });

    it('starts at 612.36g of silver, or 87.48g of gold', () => {
        expect(run({}).nisab).toBeCloseTo((612.36 / 31.1035) * 20, 6);
        expect(run({ nisabStandard: 'gold' }).nisab).toBeCloseTo((87.48 / 31.1035) * 2000, 6);
    });
});

it('counts an account with no fund type at the equity pension share, which is ZakatFlow\'s reading', () => {
    expect(counted({ fourOhOneKVestedBalance: 10_000 })).toBeCloseTo(counted({ pensionFunds: { equity: 10_000 } }), 6);
    expect(counted({ pensionFunds: { gold: 10_000 } })).toBeCloseTo(2_700, 6);
});
