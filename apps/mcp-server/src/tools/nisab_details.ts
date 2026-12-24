/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { z } from 'zod';
import type { ZakatMethodologyConfig } from '@zakatflow/core';
import { priceFreshness, type MetalPrices } from '../prices.js';

export const nisabDetailsSchema = z.object({
    standard: z.enum(['gold', 'silver']),
    gramsRequired: z.number(),
    nisabValue: z.number(),
    asOf: z.string().nullable(),
    freshness: z.enum(['current', 'stale', 'fallback']),
    basis: z.enum(['default', 'override']),
});

/** Keep the actual USD threshold and price snapshot. Never fetch again to explain an estimate. */
export function nisabDetails(
    preset: ZakatMethodologyConfig,
    nisabValue: number,
    prices: MetalPrices,
    override?: 'gold' | 'silver',
): z.infer<typeof nisabDetailsSchema> {
    const rules = preset.thresholds.nisab;
    const standard = override ?? rules.default_standard;
    return {
        standard,
        gramsRequired: standard === 'gold' ? rules.gold_grams : rules.silver_grams,
        nisabValue,
        asOf: prices.asOf,
        freshness: priceFreshness(prices.asOf),
        basis: override ? 'override' : 'default',
    };
}
