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

import { fieldToStepMapping, type ZakatFormData } from '@zakatflow/core';

/** The switch that has to be on before the engine counts the amounts entered in a step. */
const STEP_FLAGS: Partial<Record<string, keyof ZakatFormData>> = {
    'precious-metals': 'hasPreciousMetals',
    'crypto': 'hasCrypto',
    'trusts': 'hasTrusts',
    'real-estate': 'hasRealEstate',
    'business': 'hasBusiness',
    'illiquid-assets': 'hasIlliquidAssets',
    'debt-owed': 'hasDebtOwedToYou',
    'tax': 'hasTaxPayments',
};

/**
 * The category switches to turn on for amounts that were imported rather than typed into their
 * own step. Without them the engine ignores the amounts.
 */
export function getCategoryFlags(amounts: Partial<ZakatFormData>): Partial<ZakatFormData> {
    const flags: Partial<Record<keyof ZakatFormData, boolean>> = {};
    for (const [field, value] of Object.entries(amounts)) {
        const flag = STEP_FLAGS[fieldToStepMapping[field as keyof ZakatFormData] ?? ''];
        if (flag && typeof value === 'number' && value > 0) flags[flag] = true;
    }
    return flags as Partial<ZakatFormData>;
}
