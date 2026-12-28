/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { describe, expect, it } from 'vitest';
import { type Madhab, type ZakatFormData, ZAKAT_PRESETS, calculateZakat, defaultFormData, getEducationCountry, getOurReadings, readFormData, validateConfig } from '../index';

const run = (madhab: Madhab, data: Partial<ZakatFormData>) => calculateZakat({ ...defaultFormData, madhab, ...data });
/** $40,000 in a 529 plan, of which $10,000 is growth. By hand: 25% tax and the 10% penalty take $3,500 off the growth. */
const PLAN = { educationSavings: 40_000, educationSavingsGrowth: 10_000 };

describe('the balance of a 529 plan', () => {
    it.each([
        ['hanafi', 40_000, 40_000], ['tahir_anwar', 40_000, 40_000], ['bradford', 0, 0],
        ['amja', 36_500, 40_000], ['maliki', 36_500, 40_000], ['hanbali', 36_500, 40_000], ['shafii', 36_500, 40_000], ['qaradawi', 36_500, 40_000],
    ] as const)('%s counts %d, or %d when the growth is unknown', (madhab, withGrowth, without) => {
        expect(run(madhab, PLAN).totalAssets).toBeCloseTo(withGrowth, 6);
        const unknown = run(madhab, { educationSavings: 40_000 });
        expect(unknown.totalAssets).toBeCloseTo(without, 6);
        expect(unknown).not.toHaveProperty('unassessedAssets');
        expect(unknown.enhancedBreakdown.retirement.items).toEqual([{ name: '529 Plan', value: 40_000, zakatableAmount: without, zakatablePercent: without / 40_000 }]);
    });

    it('is left out as a subtotal by a method with no rule for it', () => {
        const result = run('uk_nzf', { ...PLAN, checkingAccounts: 50_000 });
        expect(result.totalAssets).toBe(50_000);
        expect(result.unassessedAssets).toEqual([{ name: '529 Plan', value: 40_000 }]);
        expect(result.enhancedBreakdown.retirement.items).toEqual([]);
        expect(run('uk_nzf', { checkingAccounts: 50_000 })).not.toHaveProperty('unassessedAssets');
    });

    it('takes tax and the penalty off the growth, at the rates that apply, and never more than the growth', () => {
        expect(run('amja', { ...PLAN, estimatedTaxRate: 0.4 }).totalAssets).toBeCloseTo(35_000, 6);
        expect(run('amja', { ...PLAN, estimatedTaxRate: 1 }).totalAssets).toBeCloseTo(30_000, 6);
        expect(run('amja', { educationSavings: 10_000, educationSavingsGrowth: 50_000 }).totalAssets).toBeCloseTo(6_500, 6);
        expect(run('amja', { educationSavingsGrowth: 50_000 }).totalAssets).toBe(0);
        // The age at which a retirement account opens has nothing to do with it
        expect(run('amja', { ...PLAN, isOver59Half: true }).totalAssets).toBeCloseTo(36_500, 6);
    });

    it('still counts after the person moved to a country without such plans', () => {
        expect(getEducationCountry({ country: 'GB', currency: 'GBP' })?.meta.code).toBe('US');
        expect(run('amja', { ...PLAN, country: 'GB', currency: 'GBP' }).totalAssets).toBeCloseTo(36_500, 6);
    });

    it('is not needed by an older report, and a wrong growth is reported', () => {
        const { educationSavings: _none, ...older } = { ...defaultFormData, madhab: 'amja' as const, checkingAccounts: 50_000 };
        expect(calculateZakat(older as ZakatFormData).totalAssets).toBe(50_000);
        expect(readFormData(PLAN)).toEqual(PLAN);
        expect(run('amja', { ...PLAN, educationSavingsGrowth: -5 }).invalidFields).toEqual(['educationSavingsGrowth']);
    });

    it('says that counting the full balance is our reading', () => {
        for (const id of ['hanafi', 'tahir_anwar'] as const) {
            expect(getOurReadings(ZAKAT_PRESETS[id])).toContainEqual({ rule: 'assets.education_savings', note: expect.stringMatching(/full balance.*ZakatFlow's reading/) });
        }
        expect(ZAKAT_PRESETS.uk_nzf.assets.education_savings).toBeUndefined();
        expect(validateConfig(ZAKAT_PRESETS.uk_nzf).errors).toEqual([]);
    });
});
