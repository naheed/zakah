/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { z } from 'zod';
import type { ZakatCalculationResult, ZakatMethodologyConfig } from '@zakatflow/core';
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
    standard = override ?? preset.thresholds.nisab.default_standard,
): z.infer<typeof nisabDetailsSchema> {
    const rules = preset.thresholds.nisab;
    return {
        standard,
        gramsRequired: standard === 'gold' ? rules.gold_grams : rules.silver_grams,
        nisabValue,
        asOf: prices.asOf,
        freshness: priceFreshness(prices.asOf),
        basis: override === standard ? 'override' : 'default',
    };
}

/** Names the metal, and says so when the method changed it because gold is all the person has. */
export function describeNisabStandard(
    { nisabStandard }: Pick<ZakatCalculationResult, 'nisabStandard'>,
    preset: ZakatMethodologyConfig,
    override?: 'gold' | 'silver',
): string {
    if (nisabStandard !== (override ?? preset.thresholds.nisab.default_standard)) {
        return `${nisabStandard} standard, because this method uses it when gold is the only wealth that counts`;
    }
    return `${nisabStandard} standard, ${override ? 'user override' : 'method default'}`;
}
