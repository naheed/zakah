import { describe, expect, it } from 'vitest';
import { defaultFormData, ZAKAT_PRESETS, type Madhab } from '@zakatflow/core';
import { applyFormUpdates } from '../formUpdates';

describe('applyFormUpdates', () => {
    it.each(Object.keys(ZAKAT_PRESETS))('uses the nisab standard of %s when it is selected', (madhab) => {
        const other = { ...defaultFormData, madhab: (madhab === 'hanafi' ? 'shafii' : 'hanafi') as Madhab };
        expect(applyFormUpdates(other, { madhab: madhab as Madhab }).nisabStandard)
            .toBe(ZAKAT_PRESETS[madhab].thresholds.nisab.default_standard);
    });

    it('switches back when returning to a silver methodology', () => {
        const shafii = applyFormUpdates(defaultFormData, { madhab: 'shafii' });
        expect(shafii.nisabStandard).toBe('gold');
        expect(applyFormUpdates(shafii, { madhab: 'hanafi' }).nisabStandard).toBe('silver');
    });

    it('keeps a standard the user chose, until the methodology changes', () => {
        const shafii = applyFormUpdates(defaultFormData, { madhab: 'shafii' });
        const chosen = applyFormUpdates(shafii, { nisabStandard: 'silver' });
        expect(applyFormUpdates(chosen, { checkingAccounts: 500 }).nisabStandard).toBe('silver');
        expect(applyFormUpdates(chosen, { madhab: 'shafii' }).nisabStandard).toBe('silver');
    });

    it('keeps a standard sent together with the methodology', () => {
        expect(applyFormUpdates(defaultFormData, { madhab: 'maliki', nisabStandard: 'silver' }).nisabStandard)
            .toBe('silver');
    });
});
