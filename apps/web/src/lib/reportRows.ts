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

import {
    DEFAULT_CONFIG,
    ZAKAT_PRESETS,
    calculateTotalLiabilities,
    defaultFormData,
    type CalculatedAssetCategory,
    type EnhancedAssetBreakdown,
    type ZakatCalculationResult,
    type ZakatFormData,
} from '@zakatflow/core';

/**
 * Rows shared by the report page, the PDF and the CSV, so that all three list every asset and
 * debt and add up to the totals above them.
 */

export type ReportAssetKey = Exclude<keyof EnhancedAssetBreakdown, 'liabilities' | 'exempt'>;

const ASSET_ORDER: Record<ReportAssetKey, number> = {
    liquidAssets: 0,
    investments: 1,
    retirement: 2,
    preciousMetals: 3,
    crypto: 4,
    realEstate: 5,
    business: 6,
    debtOwedToYou: 7,
    trusts: 8,
    illiquidAssets: 9,
};

export const REPORT_ASSET_KEYS = (Object.keys(ASSET_ORDER) as ReportAssetKey[])
    .sort((a, b) => ASSET_ORDER[a] - ASSET_ORDER[b]);

export function getReportAssets(breakdown: EnhancedAssetBreakdown): { key: ReportAssetKey; cat: CalculatedAssetCategory }[] {
    return REPORT_ASSET_KEYS
        .map(key => ({ key, cat: breakdown[key] }))
        .filter(({ cat }) => cat && cat.total > 0);
}

/**
 * How the report gets from everything entered to the zakatable wealth.
 * `totalAssets` in the result already leaves out what does not count, so it is not what the person entered.
 */
export function getReportSum(result: Pick<ZakatCalculationResult, 'totalAssets' | 'enhancedBreakdown' | 'unassessedAssets'>) {
    const amounts = [
        ...getReportAssets(result.enhancedBreakdown).map(({ cat }) => cat.total),
        result.enhancedBreakdown.exempt?.total ?? 0,
        ...(result.unassessedAssets ?? []).map(({ value }) => value),
    ];
    const entered = amounts.reduce((sum, amount) => sum + amount, 0);
    return { entered, notCounted: Math.max(0, entered - result.totalAssets) };
}

/** What the Zakat due includes for earlier years of a repaid debt, or null. */
export function getPastYearsNote({ pastYears }: Pick<ZakatCalculationResult, 'pastYears'>, format: (amount: number) => string) {
    if (!pastYears) return null;
    const { years, zakat } = pastYears;
    return `This includes ${format(zakat)} for the ${years === 1 ? 'earlier year' : `${years} earlier years`} that the repaid debt was owed to you.`;
}

const LIABILITY_FIELDS = [
    { key: 'monthlyLivingExpenses', label: 'Living Expenses', isRecurring: true },
    { key: 'insuranceExpenses', label: 'Insurance', isRecurring: false },
    { key: 'creditCardBalance', label: 'Credit Card Balance', isRecurring: false },
    { key: 'unpaidBills', label: 'Unpaid Bills', isRecurring: false },
    { key: 'monthlyMortgage', label: 'Housing / Mortgage', isRecurring: true },
    { key: 'studentLoansDue', label: 'Student Loans', isRecurring: true },
    { key: 'propertyTax', label: 'Property Tax', isRecurring: false },
    { key: 'lateTaxPayments', label: 'Late Tax Payments', isRecurring: false },
] as const satisfies readonly { key: keyof ZakatFormData; label: string; isRecurring: boolean }[];

export interface LiabilityRow {
    label: string;
    amount: number;
    deduction: number;
    isRecurring: boolean;
    isAnnualized: boolean;
    rule: string;
}

/** Every debt the person entered and what it deducts, including debts that deduct nothing. */
export function getLiabilityRows(data: ZakatFormData): LiabilityRow[] {
    const config = ZAKAT_PRESETS[data.madhab] ?? DEFAULT_CONFIG;
    return LIABILITY_FIELDS.flatMap(({ key, label, isRecurring }) => {
        const amount = data[key];
        const isTax = key === 'propertyTax' || key === 'lateTaxPayments';
        if (!(amount > 0) || (isTax && !data.hasTaxPayments)) return [];

        const deduction = calculateTotalLiabilities({ ...defaultFormData, hasTaxPayments: isTax, [key]: amount }, config);
        const isAnnualized = deduction > amount;
        const rule = deduction === 0 ? 'Not Deductible'
            : isAnnualized ? 'Annualized (12 Mo.)'
                : isRecurring ? 'Current Month' : 'Full Value';
        return [{ label, amount, deduction, isRecurring, isAnnualized, rule }];
    });
}
