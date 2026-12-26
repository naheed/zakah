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

import type { FundType, ZakatFormData } from '@zakatflow/core';

type NumericField = {
    [K in keyof ZakatFormData]-?: ZakatFormData[K] extends number ? K : never;
}[keyof ZakatFormData];

/** One amount on the form. Funds are kept by type, and accounts without a field of their own by country, each in one object. */
export type AmountField = NumericField | `${'investmentFunds' | 'pensionFunds'}.${FundType}` | `countryAccounts.${string}`;

const GROUPS = ['investmentFunds', 'pensionFunds', 'countryAccounts'] as const;
type Amounts = Record<string, number | undefined>;

function inGroup(field: string) {
    const [group, key] = field.split('.');
    return key ? { group: group as (typeof GROUPS)[number], key } : null;
}

export function getAmount(data: Partial<ZakatFormData>, field: AmountField): number {
    const place = inGroup(field);
    const value = place ? (data[place.group] as Amounts | undefined)?.[place.key] : data[field as NumericField];
    return typeof value === 'number' ? value : 0;
}

/** The update that sets one amount, keeping the others in its group. */
export function setAmount(data: Partial<ZakatFormData>, field: AmountField, value: number): Partial<ZakatFormData> {
    const place = inGroup(field);
    return place ? { [place.group]: { ...data[place.group], [place.key]: value } } : { [field]: value };
}

/** Every amount that is filled in, with the ones in a group listed one by one. */
export function listAmounts(data: Partial<ZakatFormData>): [AmountField, number][] {
    return [
        ...Object.entries(data),
        ...GROUPS.flatMap(group => Object.entries(data[group] ?? {}).map(([key, value]) => [`${group}.${key}`, value] as const)),
    ].filter((entry): entry is [AmountField, number] => typeof entry[1] === 'number' && entry[1] !== 0);
}

/** The updates that add imported amounts to the ones already on the form. */
export function addAmounts(current: Partial<ZakatFormData>, added: Partial<ZakatFormData>): Partial<ZakatFormData> {
    return listAmounts(added).reduce<Partial<ZakatFormData>>((updates, [field, value]) => ({
        ...updates,
        ...setAmount({ ...current, ...updates }, field, getAmount(current, field) + value),
    }), {});
}

/** The updates that take imported amounts off again. What the person typed on top of them stays. */
export function subtractAmounts(current: Partial<ZakatFormData>, removed: Partial<ZakatFormData>): Partial<ZakatFormData> {
    return listAmounts(removed).reduce<Partial<ZakatFormData>>((updates, [field, value]) => ({
        ...updates,
        ...setAmount({ ...current, ...updates }, field, Math.max(0, Math.round((getAmount(current, field) - value) * 100) / 100)),
    }), {});
}
