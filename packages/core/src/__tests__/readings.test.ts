/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { describe, expect, it } from 'vitest';
import { getOurReadings, ZAKAT_PRESETS } from '../config/index';
import type { MethodologyGuidance, ZakatMethodologyConfig } from '../config/types';

const PRESETS = Object.entries(ZAKAT_PRESETS);

/** Every guidance block that says it is our reading, wherever it stands in the config. */
function markedIn(value: unknown): MethodologyGuidance[] {
    if (!value || typeof value !== 'object') return [];
    const { guidance } = value as { guidance?: MethodologyGuidance };
    return [
        ...(guidance && (guidance.basis === 'our_reading' || guidance.our_reading) ? [guidance] : []),
        ...Object.values(value).flatMap(markedIn),
    ];
}

describe('rules that are our own reading', () => {
    it.each(PRESETS)('%s lists every one of them, and its description says so', (_, config) => {
        const readings = getOurReadings(config);
        expect(readings).toHaveLength(markedIn(config).length);
        expect(readings.map(({ note }) => note)).toEqual(expect.arrayContaining(markedIn(config).map(({ our_reading }) => our_reading)));
        if (readings.length > 0) expect(config.meta.description).toMatch(/our own readings?/);
    });

    it('names the rule, and says which part is ours when a source gives the rest', () => {
        const { assets, ...rest } = ZAKAT_PRESETS.uk_nzf;
        const changed: ZakatMethodologyConfig = {
            ...rest,
            assets: { ...assets, crypto: { ...assets.crypto, guidance: { why: 'A reason.', sources: [{ title: 'A source' }], basis: 'published', our_reading: 'The share is our estimate.' } } },
        };
        expect(getOurReadings(changed)).toContainEqual({ rule: 'assets.crypto', note: 'The share is our estimate.' });
        expect(getOurReadings(changed)).toContainEqual(expect.objectContaining({ rule: 'assets.trusts' }));
        expect(getOurReadings(changed)).not.toContainEqual(expect.objectContaining({ rule: 'liabilities' }));
    });
});
