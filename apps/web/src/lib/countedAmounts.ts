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

import { calculateZakat, type ZakatFormData } from '@zakatflow/core';
import { type AmountField, getAmount, setAmount } from './formAmounts';
import { TOPICS } from './topics';

/**
 * Far above the nisab and every debt, so that neither hides the effect of one amount.
 * It is in two fields, so that there is still plenty when one of them is the amount we measure.
 */
const PLENTY = { checkingAccounts: 1e9, savingsAccounts: 1e9 };
const ALL_TOPICS_ON = Object.fromEntries(TOPICS.map(({ flag }) => [flag, true])) as Partial<ZakatFormData>;

function measure(data: ZakatFormData, updates: Partial<ZakatFormData>) {
    const { netZakatableWealth, zakatDue } = calculateZakat({ ...data, ...ALL_TOPICS_ON, ...PLENTY, ...updates });
    return { netZakatableWealth, zakatDue };
}

/** How much of an amount the chosen method counts, or takes off for a debt. It asks the engine, so the two always agree. */
export function getCountedAmount(data: ZakatFormData, field: AmountField, amount = getAmount(data, field)): number {
    const [without, withAmount] = [0, amount].map(value => measure(data, setAmount(data, field, value)).netZakatableWealth);
    return Math.round(Math.abs(withAmount - without) * 100) / 100;
}

/** Whether the chosen method uses this amount at all. If not, there is no reason to ask for it. */
export function isFieldUsed(data: ZakatFormData, field: AmountField): boolean {
    const [without, withAmount] = [0, 10_000].map(value => measure(data, setAmount(data, field, value)));
    return Math.abs(withAmount.netZakatableWealth - without.netZakatableWealth) > 0.01 || Math.abs(withAmount.zakatDue - without.zakatDue) > 0.01;
}

/** Whether the answer to a question makes a difference, given the other answers. */
export function doesAnswerMatter(data: ZakatFormData, sample: Partial<ZakatFormData>, one: Partial<ZakatFormData>, other: Partial<ZakatFormData>): boolean {
    return measure({ ...data, ...sample }, one).zakatDue !== measure({ ...data, ...sample }, other).zakatDue;
}
