/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

import { describe, it, expect } from 'vitest';
import { calculateZakat, defaultFormData, ZakatFormData } from '../zakatCalculations';
import { ZAKAT_PRESETS } from '../config/presets';
import { ZakatMethodologySchema } from '../config/schema';

describe('Crypto liquidity_pool_rate (Simple Zakat Guide pp. 75-76)', () => {
    const lpProfile: ZakatFormData = {
        ...defaultFormData,
        hasCrypto: true,
        cryptoCurrency: 10000,
        stakedAssets: 5000,
        stakedRewardsVested: 1000,
        liquidityPoolValue: 20000,
    };

    it('excludes LP principal while held under Bradford (0%) while keeping crypto and staking at 100%', () => {
        const result = calculateZakat({ ...lpProfile, madhab: 'bradford' });
        // 10k BTC/ETH + 5k staked + 1k rewards = 16k; 20k LP principal excluded
        expect(result.totalAssets).toBe(16000);
        expect(result.enhancedBreakdown.crypto.total).toBe(36000);
        expect(result.enhancedBreakdown.crypto.zakatableAmount).toBe(16000);
        expect(result.zakatDue).toBe(400);
    });

    it('preserves 100% LP principal fallback (trading_rate) across all other official methodologies', () => {
        for (const [id, config] of Object.entries(ZAKAT_PRESETS)) {
            if (id === 'bradford') continue;
            expect(config.assets.crypto.liquidity_pool_rate).toBeUndefined();
            const result = calculateZakat(
                { ...lpProfile, madhab: id as ZakatFormData['madhab'] },
                undefined,
                undefined,
                config
            );
            expect(result.totalAssets).toBe(36000);
            expect(result.enhancedBreakdown.crypto.zakatableAmount).toBe(36000);
        }
    });

    it('keeps liquidity_pool_rate optional in ZMCS schema for backward compatibility', () => {
        const legacyConfig = structuredClone(ZAKAT_PRESETS.hanafi);
        delete legacyConfig.assets.crypto.liquidity_pool_rate;
        expect(ZakatMethodologySchema.safeParse(legacyConfig).success).toBe(true);
    });
});
