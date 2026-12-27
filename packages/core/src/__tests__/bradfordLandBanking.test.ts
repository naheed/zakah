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

describe('Bradford land banking / inactive real estate (Simple Zakat Guide p. 64)', () => {
    const landProfile: ZakatFormData = {
        ...defaultFormData,
        hasRealEstate: true,
        landBankingValue: 100000,
        checkingAccounts: 10000,
    };

    it('exempts inactive land banking annually under Bradford while taxing active realEstateForSale at 100%', () => {
        const bradfordLand = calculateZakat({ ...landProfile, madhab: 'bradford' });
        expect(bradfordLand.totalAssets).toBe(10000);
        expect(bradfordLand.enhancedBreakdown.realEstate.total).toBe(100000);
        expect(bradfordLand.enhancedBreakdown.realEstate.zakatableAmount).toBe(0);
        expect(bradfordLand.zakatDue).toBe(250);

        const bradfordForSale = calculateZakat({
            ...landProfile,
            madhab: 'bradford',
            realEstateForSale: 200000,
        });
        expect(bradfordForSale.totalAssets).toBe(210000);
        expect(bradfordForSale.enhancedBreakdown.realEstate.zakatableAmount).toBe(200000);
        expect(bradfordForSale.zakatDue).toBe(5250);
    });

    it('counts it in full in every other official methodology except Maliki, which counts it once when it is sold', () => {
        for (const [id, config] of Object.entries(ZAKAT_PRESETS)) {
            const result = calculateZakat(
                { ...landProfile, madhab: id as ZakatFormData['madhab'] },
                undefined,
                undefined,
                config
            );
            const counted = ['bradford', 'maliki'].includes(id) ? 0 : 100000;
            expect(result.enhancedBreakdown.realEstate.zakatableAmount).toBe(counted);
            expect(result.totalAssets).toBe(10000 + counted);
        }
    });
});
