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

import { ZakatFormData } from "./zakatTypes";

/**
 * Aggregates multiple partial form data objects into a single one (summing numbers).
 */
export function aggregateResults(results: Partial<ZakatFormData>[]): Partial<ZakatFormData> {
    const totalData: Partial<ZakatFormData> = {};

    results.forEach(res => {
        (Object.keys(res) as (keyof ZakatFormData)[]).forEach(key => {
            const val = res[key];
            if (typeof val === 'number') {
                const current = (totalData[key] as number | undefined) ?? 0;
                (totalData as any)[key] = current + val;
            }
        });
    });

    return totalData;
}
