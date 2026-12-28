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

import { debugLog } from '../debug';
import { LiabilityItem, ZakatFormData } from '../zakatTypes';
import { ZakatMethodologyConfig } from '../config/types';
import { DEFAULT_CONFIG } from '../config/defaults';
import { ZAKAT_PRESETS } from '../config/presets';
import { defaultFormData } from './utils';
import { calculateTotalAssets } from './assets';

// =============================================================================
// Liability Calculation Engine (ZMCS v1.0)
// =============================================================================
//
// calculateLiabilityDeductions lists what each debt deducts under the methodology
// config, and calculateTotalLiabilities adds it up, so the itemized report and the
// total can't disagree. It supports 4 deduction methods:
//
//   1. 'no_deduction'     — Return 0 (Shafi'i: debts don't prevent Zakat)
//   2. 'full_deduction'   — All debts fully deductible (Hanafi/Hanbali)
//   3. '12_month_rule'    — Debts due within the coming year (Maliki/Bradford)
//   4. 'current_due_only' — Only this month's payments (AMJA strict)
//
// Per-category debt types allow granular control:
//   - 'full': Annual (12× monthly) approximation
//   - '12_months': Same as full (12× monthly)
//   - 'current_due': Monthly amount (1× monthly)
//   - 'none': Not deductible
//
// BUGS FIXED (v1.0):
//   - Removed accidental 360× multiplier on housing 'full' (was monthlyMortgage * 12 * 30)
//   - Fixed double-addition of studentLoansDue for 'full' type
//   - Insurance and unpaid bills now governed by per-category config rules
//   - Tax liabilities now governed by config (were outside personal_debt.types check)
//

/** Monthly amounts: an annual rule deducts 12 payments, 'current_due' deducts one. */
function calcRecurring(monthlyAmount: number, rule: string | undefined): number {
    switch (rule) {
        case 'full':
        case '12_months':
            return monthlyAmount * 12;
        case 'current_due':
            return monthlyAmount;
        default:
            return 0;
    }
}

/** Lump sums are deducted as entered unless the methodology excludes them. */
function calcLumpSum(amount: number, rule: string | undefined): number {
    return rule === 'full' || rule === '12_months' || rule === 'current_due' ? amount : 0;
}

/** Shrinks every deduction by the same share when the methodology caps their total. */
function applyCap(items: LiabilityItem[], data: ZakatFormData, config: ZakatMethodologyConfig): LiabilityItem[] {
    const { cap } = config.liabilities.personal_debt;
    if (!cap || cap === 'none') return items;
    const limit = cap === 'total_cash'
        ? data.checkingAccounts + data.savingsAccounts + data.cashOnHand + data.digitalWallets + data.foreignCurrency
        : calculateTotalAssets(data, config);
    const total = items.reduce((sum, item) => sum + item.value, 0);
    return total <= limit ? items : items.map((item) => ({ ...item, value: item.value * limit / total })).filter((item) => item.value > 0);
}

/** What each debt deducts from zakatable wealth. Debts that deduct nothing are left out. */
export function calculateLiabilityDeductions(
    data: ZakatFormData,
    config: ZakatMethodologyConfig = DEFAULT_CONFIG
): LiabilityItem[] {
    const { method, personal_debt: personalRules } = config.liabilities;
    if (method === 'no_deduction' || !personalRules.deductible) return [];

    // Without per-type rules, the global method decides whether monthly costs are annualized
    const isAnnual = method === 'full_deduction' || method === '12_month_rule';
    const monthlyRule = isAnnual ? '12_months' : 'current_due';
    const types = personalRules.types ?? {
        living_expenses: monthlyRule,
        insurance: 'full',
        credit_cards: 'full',
        unpaid_bills: 'full',
        housing: monthlyRule,
        student_loans: monthlyRule,
        taxes: 'full',
    };

    const items: LiabilityItem[] = [
        { name: 'Living Expenses', value: calcRecurring(data.monthlyLivingExpenses, types.living_expenses) },
        { name: 'Insurance', value: calcLumpSum(data.insuranceExpenses, types.insurance) },
        { name: 'Credit Card', value: calcLumpSum(data.creditCardBalance, types.credit_cards) },
        { name: 'Unpaid Bills', value: calcLumpSum(data.unpaidBills, types.unpaid_bills) },
        { name: 'Mortgage', value: calcRecurring(data.monthlyMortgage, types.housing) },
        { name: 'Student Loans', value: calcRecurring(data.studentLoansDue, types.student_loans) },
    ];
    if (data.hasTaxPayments) {
        items.push(
            { name: 'Property Tax', value: calcLumpSum(data.propertyTax, types.taxes) },
            { name: 'Late Taxes', value: calcLumpSum(data.lateTaxPayments, types.taxes) },
        );
    }
    return applyCap(items.filter((item) => item.value > 0), data, config);
}

export function calculateTotalLiabilities(
    data: ZakatFormData,
    config: ZakatMethodologyConfig = DEFAULT_CONFIG
): number {
    const items = calculateLiabilityDeductions(data, config);
    const total = items.reduce((sum, item) => sum + item.value, 0);

    debugLog('[ZMCS Liabilities] Deductions:', items, 'total:', total);
    return total;
}

/**
 * What must be true for the debts that a method took off. The calculator can't check it, and someone
 * who switches methods on the result has not seen the debts page of the new method.
 */
export function getDebtConditions(data: ZakatFormData, config: ZakatMethodologyConfig = ZAKAT_PRESETS[data.madhab] ?? DEFAULT_CONFIG): string[] {
    const { surplus_assets_first, loans_only_in_hardship, exclude_loan_interest } = config.liabilities.personal_debt;
    const { monthlyMortgage, studentLoansDue } = data;
    const takesOffDebts = calculateTotalLiabilities(data, config) > 0;
    const takesOffLoans = calculateTotalLiabilities({ ...defaultFormData, monthlyMortgage, studentLoansDue }, { ...config, liabilities: { ...config.liabilities, personal_debt: { ...config.liabilities.personal_debt, cap: 'none' } } }) > 0;
    return [
        ...(surplus_assets_first && takesOffDebts ? ["If you own things beyond your needs, such as a second car, only the debts that their value can't cover are taken off."] : []),
        ...(loans_only_in_hardship && takesOffLoans ? ['Loan payments are taken off only if paying Zakat would make them hard to afford.'] : []),
        ...(exclude_loan_interest && takesOffLoans ? ["The interest in a loan payment can't be taken off."] : []),
    ];
}
