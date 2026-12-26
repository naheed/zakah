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

import { useContext } from 'react';
import { parseDay } from '@zakatflow/core';
import { ZakatPersistenceContext } from '@/context/ZakatPersistenceContext';
import { getMetalPrices } from '@/lib/region';
import { useCurrency } from './useCurrency';
import { useNisab } from './useNisab';

/**
 * The gold and silver prices that the calculation uses, per troy ounce, in the currency the person chose.
 * An open saved report keeps the prices it was calculated with. Everything else uses today's.
 */
export function useMetalPrices() {
    const currency = useCurrency();
    const source = useContext(ZakatPersistenceContext)?.priceSource;
    const day = source && 'day' in source ? source.day : undefined;
    const { data, isLoading } = useNisab(day ? parseDay(day) : undefined);
    if (source && 'gold' in source && source.currency === currency) {
        return { goldPrice: source.gold, silverPrice: source.silver, lastUpdated: source.asOf, isLoading: false, isBackup: false };
    }
    const { gold, silver, isLive } = getMetalPrices(data, currency);
    return {
        goldPrice: gold,
        silverPrice: silver,
        /** The day the prices are from (YYYY-MM-DD), or null for the built-in backup prices. */
        lastUpdated: isLive ? data?.date ?? null : null,
        isLoading,
        /** The day's prices could not be loaded. False while they are still loading. */
        isBackup: !isLive && !isLoading && !day,
    };
}
