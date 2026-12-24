import { describe, expect, it } from 'vitest';
import { ZAKAT_PRESETS, calculateZakat, defaultFormData } from '../index';
import type { ZakatFormData } from '../index';

describe('Roth IRA contributions', () => {
    // Worked examples from Joe Bradford's guides:
    // https://joebradford.net/newsletter/zakat-on-retirement-accounts/
    // https://joebradford.substack.com/p/zakat-on-retirement-accounts-a-complete
    it.each([
        { contributions: 48000, earnings: 4000, zakatDue: 360 },
        { contributions: 40000, earnings: 25000, zakatDue: 300 },
    ])('matches Bradford\'s example of $contributions in contributions', ({ contributions, earnings, zakatDue }) => {
        const result = calculateZakat({
            ...defaultFormData,
            madhab: 'bradford',
            rothIRAContributions: contributions,
            rothIRAEarnings: earnings,
        });
        expect(result.zakatDue).toBeCloseTo(zakatDue);
        expect(result.enhancedBreakdown.retirement.zakatableAmount).toBeCloseTo(contributions * 0.3);
    });

    it.each(Object.keys(ZAKAT_PRESETS))('itemizes contributions at the configured rate under %s', (madhab) => {
        const result = calculateZakat({
            ...defaultFormData,
            madhab: madhab as ZakatFormData['madhab'],
            rothIRAContributions: 20000,
        });
        const rate = ZAKAT_PRESETS[madhab].assets.retirement.roth_contributions_rate;
        const [item] = result.enhancedBreakdown.retirement.items;
        expect(item.zakatablePercent).toBe(rate);
        expect(item.zakatableAmount).toBeCloseTo(20000 * rate);
        expect(result.enhancedBreakdown.retirement.zakatableAmount).toBeCloseTo(result.totalAssets);
    });
});
