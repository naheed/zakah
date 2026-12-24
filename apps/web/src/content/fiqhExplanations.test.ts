/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

import { describe, expect, it } from 'vitest';
import { ZAKAT_PRESETS, calculateTotalLiabilities, defaultFormData, type ZakatMethodologyConfig } from '@zakatflow/core';
import { getFiqhExplanations } from './fiqhExplanations';

const TOOLTIPS = [
    ['monthlyLiving', 'monthlyLivingExpenses'],
    ['mortgageDeduction', 'monthlyMortgage'],
    ['studentLoans', 'studentLoansDue'],
] as const;

/** What the tooltip title tells the person will be deducted from a payment of 1. */
const promised = (title: string) => /12/.test(title) ? 12 : /not deductible/i.test(title) ? 0 : /current/i.test(title) ? 1 : NaN;

const configs: [string, ZakatMethodologyConfig][] = Object.entries(ZAKAT_PRESETS);
const withoutTypes = configs.map(([id, config]): [string, ZakatMethodologyConfig] => [
    `${id} without rules per debt`,
    { ...config, liabilities: { ...config.liabilities, personal_debt: { ...config.liabilities.personal_debt, types: undefined } } },
]);

describe.each(configs)('%s debt tooltips', (_, config) => {
    it.each(TOOLTIPS)('%s matches what the engine deducts', (tooltip, field) => {
        const deducted = calculateTotalLiabilities({ ...defaultFormData, [field]: 1 }, config);
        expect(promised(getFiqhExplanations(config)[tooltip].title)).toBe(deducted);
    });
});

describe.each(withoutTypes)('%s', (_, config) => {
    // The engine never annualizes student loans without a rule of their own
    it.each(TOOLTIPS.slice(0, 2))('%s matches what the engine deducts', (tooltip, field) => {
        const deducted = calculateTotalLiabilities({ ...defaultFormData, [field]: 1 }, config);
        expect(promised(getFiqhExplanations(config)[tooltip].title)).toBe(deducted);
    });
});
