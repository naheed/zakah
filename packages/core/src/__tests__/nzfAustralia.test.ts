import { describe, expect, it } from 'vitest';
import { ZAKAT_PRESETS, calculateZakat, defaultFormData } from '../index';
import type { ZakatFormData } from '../index';

// Prices only set the nisab here. They are low, so that every amount below is above it.
const run = (data: Partial<ZakatFormData>) =>
    calculateZakat({ ...defaultFormData, country: 'AU', currency: 'AUD', estimatedTaxRate: 0, madhab: 'nzf_australia', nisabStandard: 'silver', ...data }, 20, 2000);
const SUPER = { countryAccounts: { au_super: 100_000 } };

it('says that NZF Australia has not endorsed it', () => {
    const { meta } = ZAKAT_PRESETS.nzf_australia;
    expect(meta.name).toContain('based on');
    expect(meta.description).toContain('NZF Australia has not reviewed or endorsed');
});

describe('super', () => {
    it.each([
        ['nzf_australia', 0, 100_000], ['bradford', 0, 30_000], ['amja', 0, 100_000], ['hanafi', 100_000, 100_000], ['uk_nzf', 27_000, 27_000],
    ] as const)('in %s counts %d while it is locked and %d from 60', (madhab, locked, open) => {
        expect(run({ ...SUPER, madhab }).totalAssets).toBeCloseTo(locked);
        // Over 59½ opens an IRA in the US, and not super
        expect(run({ ...SUPER, madhab, isOver59Half: true }).totalAssets).toBeCloseTo(locked);
        expect(run({ ...SUPER, madhab, age: 60 }).totalAssets).toBeCloseTo(open);
    });
});

it('deducts bills, cards and one mortgage payment, but no HECS debt or upcoming living costs', () => {
    const debts = { monthlyMortgage: 3_000, studentLoansDue: 400, monthlyLivingExpenses: 2_000, creditCardBalance: 300, unpaidBills: 200 };
    expect(run({ checkingAccounts: 50_000, ...debts }).totalLiabilities).toBe(3_500);
});

it('counts jewelry, and only the dividends of shares that are kept', () => {
    expect(run({ hasPreciousMetals: true, goldJewelryValue: 2_000, passiveInvestmentsValue: 10_000, dividends: 300 }).totalAssets).toBe(2_300);
});
