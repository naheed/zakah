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

import { defaultFormData, type ZakatFormData } from '@zakatflow/core';

/** The gold and silver prices that a report was calculated with, per troy ounce. */
export interface ReportPrices {
    gold: number;
    silver: number;
    currency: string;
    /** The day the prices are from (YYYY-MM-DD), or null for the built-in backup prices. */
    asOf: string | null;
}

/** The prices of the open report: its own, or the day it was saved for reports saved without them. */
export type PriceSource = ReportPrices | { day: string };

interface SavedReport {
    form_data: ZakatFormData;
    prices?: ReportPrices;
    updated_at?: string;
}

export const priceSourceOf = ({ prices, updated_at }: Pick<SavedReport, 'prices' | 'updated_at'>): PriceSource | undefined =>
    prices ?? (updated_at ? { day: new Date(updated_at).toISOString().slice(0, 10) } : undefined); // Prices are stored under the UTC day

/** Whether two calculations have the same amounts and choices. A missing field counts as its default. */
export function hasSameAnswers(a: ZakatFormData, b: ZakatFormData) {
    const normalize = (value: unknown): unknown => value && typeof value === 'object' && !Array.isArray(value)
        ? Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined).sort(([x], [y]) => x.localeCompare(y)).map(([k, v]) => [k, normalize(v)]))
        : value;
    const text = (data: ZakatFormData) => JSON.stringify(normalize({ ...defaultFormData, ...data }));
    return text(a) === text(b);
}
