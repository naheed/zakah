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


import { GOLD_PRICE_PER_OUNCE, SILVER_PRICE_PER_OUNCE, type ZakatCalculationResult, type ZakatFormData } from '@zakatflow/core';

export type Country = 'US' | 'GB';

export const COUNTRIES: { code: Country; currency: string; label: string }[] = [
    { code: 'US', currency: 'USD', label: 'United States ($)' },
    { code: 'GB', currency: 'GBP', label: 'United Kingdom (£)' },
];

/** Used only when the day's pound prices can't be loaded. From the same day as the dollar backup prices, 2026-12-25. */
const GBP_FALLBACK = { gold: 2840, silver: 33.26 };

export const isUK = (data: Pick<ZakatFormData, 'currency'>) => data.currency === 'GBP';
export const currencySymbol = (currency: string) => (currency === 'GBP' ? '£' : '$');

interface PriceRow {
    gold_price: number;
    silver_price: number;
    meta?: { gbp?: { gold_price: number; silver_price: number } } | null;
}

/** Gold and silver per troy ounce in the person's currency. isLive is false when these are our fallback prices. */
export function getMetalPrices(row: PriceRow | null | undefined, currency: string) {
    if (currency === 'GBP') {
        const gbp = row?.meta?.gbp;
        return gbp
            ? { gold: gbp.gold_price, silver: gbp.silver_price, isLive: true }
            : { ...GBP_FALLBACK, isLive: false };
    }
    return {
        gold: row?.gold_price ?? GOLD_PRICE_PER_OUNCE,
        silver: row?.silver_price ?? SILVER_PRICE_PER_OUNCE,
        isLive: !!row,
    };
}

/** Our usage totals are in dollars. */
export function toDollars(amount: number, row: PriceRow | null | undefined, currency: string) {
    if (currency !== 'GBP') return amount;
    return amount * (getMetalPrices(row, 'USD').gold / getMetalPrices(row, 'GBP').gold);
}

export const hasUSRetirement = (data: ZakatFormData) =>
    [data.fourOhOneKVestedBalance, data.traditionalIRABalance, data.rothIRAContributions, data.rothIRAEarnings, data.hsaBalance]
        .some(value => value > 0);

export const getUKPensionTotal = (data: ZakatFormData) =>
    Object.values(data.pensionFunds ?? {}).reduce((sum, value) => sum + (value ?? 0), 0);

const getFundTotal = (data: ZakatFormData) =>
    Object.values(data.investmentFunds ?? {}).reduce((sum, value) => sum + (value ?? 0), 0);

/** Whether any amount is filled in, to warn that a new currency does not convert it. */
export function hasAmounts(data: ZakatFormData) {
    const settings = new Set(['age', 'estimatedTaxRate', 'retirementWithdrawalLimit', 'dividendPurificationPercent', 'badDebtYears', 'employerSeparationAge']);
    return getUKPensionTotal(data) + getFundTotal(data) > 0
        || Object.entries(data).some(([key, value]) => typeof value === 'number' && value > 0 && !settings.has(key));
}

/** One sentence for reports when the methodology had no rule for some amounts, or null. */
export function getSubtotalNote({ unassessedAssets }: Pick<ZakatCalculationResult, 'unassessedAssets'>, format: (amount: number) => string) {
    if (!unassessedAssets?.length) return null;
    const total = unassessedAssets.reduce((sum, item) => sum + item.value, 0);
    return `This is a subtotal. The chosen method has no rule for ${format(total)} of UK pensions, so they are not included.`;
}
