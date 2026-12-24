/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

import { describe, it, expect } from 'vitest';
import {
    calculateZakat,
    defaultFormData,
    ZakatFormData,
} from '../zakatCalculations';
import { ZAKAT_PRESETS } from '../config/presets';

describe('Bradford liabilities (Simple Zakat Guide pp. 96-99)', () => {
    const fullDebtProfile: ZakatFormData = {
        ...defaultFormData,
        madhab: 'bradford',
        checkingAccounts: 100000,
        monthlyMortgage: 2500,
        monthlyLivingExpenses: 3000,
        studentLoansDue: 400,
        insuranceExpenses: 300,
        creditCardBalance: 1800,
        unpaidBills: 200,
        hasTaxPayments: true,
        propertyTax: 1500,
        lateTaxPayments: 500,
    };

    it('deducts only immediately due amounts (1 month mortgage/living/student loan + callable debts)', () => {
        const result = calculateZakat(fullDebtProfile);

        // 2500 + 3000 + 400 + 300 + 1800 + 200 + 1500 + 500 = 10,200 (never 12x mortgage or living)
        expect(result.totalLiabilities).toBe(10200);
        expect(result.netZakatableWealth).toBe(89800);
        expect(result.zakatDue).toBeCloseTo(2245, 2);
    });

    it('keeps enhancedBreakdown.liabilities.total in sync with totalLiabilities across all presets', () => {
        for (const [id, config] of Object.entries(ZAKAT_PRESETS)) {
            const result = calculateZakat({ ...fullDebtProfile, madhab: id as ZakatFormData['madhab'] }, undefined, undefined, config);
            expect(result.enhancedBreakdown.liabilities.total).toBe(result.totalLiabilities);
        }
    });

    it('uses current-month labels (not 12mo) for Bradford enhancedBreakdown liabilities', () => {
        const result = calculateZakat(fullDebtProfile);
        const names = result.enhancedBreakdown.liabilities.items.map(i => i.name);
        expect(names).toContain('Mortgage');
        expect(names).toContain('Living Expenses');
        expect(names).not.toContain('Mortgage (12mo)');
        expect(names).not.toContain('Living Expenses (12mo)');
    });
});
