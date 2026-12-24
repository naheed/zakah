import { describe, expect, it } from 'vitest';
import { ZAKAT_PRESETS, calculateZakat, defaultFormData } from '../index';
import type { ZakatFormData } from '../index';

const withRetirement = (overrides: Partial<ZakatFormData>): ZakatFormData => ({
    ...defaultFormData,
    fourOhOneKVestedBalance: 100000,
    ...overrides,
});

describe('retirement age threshold', () => {
    it('counts 30% of a 401(k) for Bradford when only the over-59½ switch is on', () => {
        const result = calculateZakat(withRetirement({ madhab: 'bradford', isOver59Half: true }));
        expect(result.totalAssets).toBe(30000);
        expect(result.zakatDue).toBeCloseTo(750);
    });

    it('keeps a 401(k) exempt for Bradford when the switch is off', () => {
        expect(calculateZakat(withRetirement({ madhab: 'bradford' })).totalAssets).toBe(0);
    });

    it('drops the early withdrawal penalty when the switch is on', () => {
        expect(calculateZakat(withRetirement({ madhab: 'amja' })).totalAssets).toBeCloseTo(65000);
        expect(calculateZakat(withRetirement({ madhab: 'amja', isOver59Half: true })).totalAssets).toBeCloseTo(75000);
    });

    it.each(Object.keys(ZAKAT_PRESETS))('treats the switch and an age of 60 the same under %s', (madhab) => {
        const accounts = {
            madhab: madhab as ZakatFormData['madhab'],
            traditionalIRABalance: 50000,
            rothIRAEarnings: 10000,
        };
        const bySwitch = calculateZakat(withRetirement({ ...accounts, isOver59Half: true }));
        const byAge = calculateZakat(withRetirement({ ...accounts, age: 60 }));
        expect(bySwitch.totalAssets).toBe(byAge.totalAssets);
        // The itemized breakdown has to add up to the total
        expect(bySwitch.enhancedBreakdown.retirement.zakatableAmount).toBeCloseTo(bySwitch.totalAssets);
    });
});
