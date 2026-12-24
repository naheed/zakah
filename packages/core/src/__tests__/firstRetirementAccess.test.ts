import { describe, expect, it } from 'vitest';
import { ZAKAT_PRESETS, calculateZakat, defaultFormData } from '../index';
import type { ZakatFormData } from '../index';

// Source: https://joebradford.net/zakat-on-retirement-health-and-education-accounts/
// "you pay zakat once on the post-tax value of what you now have access to"
const calc = (overrides: Partial<ZakatFormData>) =>
    calculateZakat({ ...defaultFormData, madhab: 'bradford', isOver59Half: true, ...overrides });

describe('first year of penalty-free retirement access', () => {
    it('matches Bradford\'s 2026 example: 30,000 less 6,000 tax gives 600', () => {
        const result = calc({ fourOhOneKVestedBalance: 30000, estimatedTaxRate: 0.2, isFirstRetirementAccessYear: true });
        expect(result.totalAssets).toBeCloseTo(24000);
        expect(result.zakatDue).toBeCloseTo(600);
    });

    it('replaces the 30% rule in the first year only', () => {
        const accounts = { fourOhOneKVestedBalance: 60000, traditionalIRABalance: 40000 };
        expect(calc({ ...accounts, isFirstRetirementAccessYear: true }).zakatDue).toBeCloseTo(1875);
        expect(calc(accounts).zakatDue).toBeCloseTo(750);
    });

    it('counts Roth earnings without tax and keeps contributions at 30%', () => {
        const result = calc({ rothIRAContributions: 20000, rothIRAEarnings: 10000, isFirstRetirementAccessYear: true });
        expect(result.totalAssets).toBeCloseTo(6000 + 10000);
        expect(result.enhancedBreakdown.retirement.zakatableAmount).toBeCloseTo(result.totalAssets);
    });

    it('needs the age threshold', () => {
        expect(calc({ fourOhOneKVestedBalance: 100000, isOver59Half: false, isFirstRetirementAccessYear: true }).totalAssets).toBe(0);
    });

    it('is not blocked by early withdrawal limits', () => {
        expect(calc({
            fourOhOneKVestedBalance: 100000,
            isFirstRetirementAccessYear: true,
            retirementWithdrawalAllowed: false,
            retirementWithdrawalLimit: 0.5,
        }).totalAssets).toBeCloseTo(75000);
    });

    it.each(Object.keys(ZAKAT_PRESETS).filter(id => id !== 'bradford'))('does not change %s', (madhab) => {
        const base = { madhab: madhab as ZakatFormData['madhab'], fourOhOneKVestedBalance: 100000, rothIRAEarnings: 10000 };
        expect(calc({ ...base, isFirstRetirementAccessYear: true }).totalAssets).toBe(calc(base).totalAssets);
    });
});
