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

import { calculateZakat, type Madhab, type ZakatFormData } from '@zakatflow/core';
import { METHOD_SUMMARIES } from '@/content/methodSummaries';
import { getFieldsForStep } from '@/hooks/useDocumentExtraction';
import { getAmount } from './formAmounts';
import { applyFormUpdates } from './formUpdates';
import { isFieldUsed } from './countedAmounts';
import { TOPICS, getTopicFields, isTopicOn } from './topics';

const METHODS = Object.keys(METHOD_SUMMARIES) as Madhab[];

/** The Zakat due with every method, on the same amounts. Picking a method on the result gives the same figure. */
export function compareMethods(data: ZakatFormData, silverPrice: number, goldPrice: number): { method: Madhab; zakatDue: number }[] {
    return METHODS.map(method => ({
        method,
        zakatDue: calculateZakat(applyFormUpdates(data, { madhab: method }), silverPrice, goldPrice).zakatDue,
    }));
}

/**
 * Whether the person was not asked for an amount that another method uses. The calculator only asks
 * for what the chosen method counts, so the other results may then be missing something.
 */
export function isMissingAmounts(data: ZakatFormData): boolean {
    const shown = [...TOPICS.filter(topic => isTopicOn(topic, data)).flatMap(getTopicFields), ...getFieldsForStep('liabilities')];
    const notAsked = shown.filter(field => getAmount(data, field) === 0 && !isFieldUsed(data, field));
    return notAsked.some(field => METHODS.some(madhab => isFieldUsed({ ...data, madhab }, field)));
}
