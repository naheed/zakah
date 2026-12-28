import { describe, expect, it } from 'vitest';
import { ZAKAT_PRESETS, calculateZakat, defaultFormData, getAssetRuleExplanations } from '../index';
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

// Sources: https://joebradford.substack.com/p/zakat-on-your-401k ("also separation from service after 55")
// and https://www.irs.gov/taxtopics/tc558, which gives the exception to plans other than IRAs
describe('leaving an employer at 55 or later', () => {
    const left = { isOver59Half: false, age: 56, employerSeparationAge: 55, estimatedTaxRate: 0.2 };
    const accounts = { fourOhOneKVestedBalance: 100_000, traditionalIRABalance: 40_000, rothIRAEarnings: 10_000 };

    it('makes only that employer\'s plan count for Bradford', () => {
        expect(calc({ ...left, ...accounts }).totalAssets).toBeCloseTo(30_000);
        expect(calc({ ...left, ...accounts, isFirstRetirementAccessYear: true }).totalAssets).toBeCloseTo(80_000);
        expect(calc({ ...left, ...accounts, employerSeparationAge: 54 }).totalAssets).toBe(0);
        expect(calc({ ...left, ...accounts, employerSeparationAge: undefined }).totalAssets).toBe(0);
    });

    it('covers only the part from that employer, such as one spouse\'s plan', () => {
        const household = { ...left, fourOhOneKVestedBalance: 200_000, separatedPlanBalance: 100_000 };
        expect(calc(household).totalAssets).toBeCloseTo(30_000);
        expect(calc({ ...household, madhab: 'maliki' }).totalAssets).toBeCloseTo(80_000 + 70_000);
        expect(calc({ ...household, separatedPlanBalance: 500_000 }).totalAssets).toBeCloseTo(60_000);
        expect(calc({ ...household, employerSeparationAge: undefined }).totalAssets).toBe(0);
    });

    it.each(['maliki', 'hanbali', 'amja', 'qaradawi'] as const)('ends the penalty on that plan, not the tax, in %s', (madhab) => {
        expect(calc({ ...left, madhab, fourOhOneKVestedBalance: 100_000 }).totalAssets).toBeCloseTo(80_000);
        expect(calc({ ...left, madhab, traditionalIRABalance: 100_000 }).totalAssets).toBeCloseTo(70_000);
    });

    it.each(['hanafi', 'shafii', 'tahir_anwar', 'uk_nzf'] as const)('changes nothing in %s, which has no penalty', (madhab) => {
        expect(calc({ ...left, ...accounts, madhab }).totalAssets).toBe(calc({ ...left, ...accounts, madhab, employerSeparationAge: undefined }).totalAssets);
    });

    it('says in the report that only the plan counts', () => {
        expect(getAssetRuleExplanations('bradford', { ...defaultFormData, ...left }).retirement.ruling).toBe('Mixed');
        expect(getAssetRuleExplanations('bradford', { ...defaultFormData, isOver59Half: false }).retirement.ruling).toBe('Exempt');
    });
});
