import { ZAKAT_PRESETS, ZakatFormData } from '@zakatflow/core';

/**
 * Merge changes into the form. Switching methodology also switches to that
 * methodology's own nisab standard, unless the same change sets one.
 */
export function applyFormUpdates(prev: ZakatFormData, updates: Partial<ZakatFormData>): ZakatFormData {
    const next = { ...prev, ...updates };
    if (next.madhab !== prev.madhab && !updates.nisabStandard) {
        const standard = ZAKAT_PRESETS[next.madhab]?.thresholds.nisab.default_standard;
        if (standard) next.nisabStandard = standard;
    }
    return next;
}
