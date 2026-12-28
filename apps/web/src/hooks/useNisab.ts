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

import { useQuery } from '@tanstack/react-query';
import { toDay } from '@zakatflow/core';
import { supabase } from '@/integrations/supabase/runtimeClient';

interface NisabData {
    date: string;
    gold_price: number;
    silver_price: number;
    currency: string;
    updated_at?: string;
    meta?: { source?: string; ratio?: number; fetched_at?: string; gbp?: { gold_price: number; silver_price: number } } | null;
}

const REFRESH_CACHE_MS = 60 * 60 * 1000;

export function useNisab(date?: Date) {
    const isLiveLookup = !date;
    // A chosen day is the person's own. Today's prices are stored under the server's day.
    const dateStr = date ? toDay(date) : new Date().toISOString().split('T')[0];

    return useQuery({
        queryKey: ['nisab', dateStr, isLiveLookup ? 'live' : 'historical'],
        queryFn: async (): Promise<NisabData | null> => {
            // 1. Try to get most recent entry on or before the requested date
            // This handles weekends, holidays, and days before market updates
            const { data } = await supabase
                .from('nisab_values')
                .select('*')
                .lte('date', dateStr)
                .order('date', { ascending: false })
                .limit(1)
                .maybeSingle();

            const row = data as NisabData | null;
            const refreshedAt = row?.meta?.fetched_at || row?.updated_at;
            const refreshedMs = refreshedAt ? Date.parse(refreshedAt) : NaN;
            const recentlyRefreshed = Number.isFinite(refreshedMs) && Date.now() - refreshedMs < REFRESH_CACHE_MS;

            if (row && (!isLiveLookup || row.date >= dateStr || recentlyRefreshed)) {
                return row;
            }

            // 2. Empty DB or stale live row — ask the Edge Function to refresh
            try {
                const { data: funcData, error: funcError } = await supabase.functions.invoke('fetch-daily-nisab', {
                    body: { mode: 'daily' }
                });

                if (funcError) {
                    console.error("Failed to fetch latest nisab from Edge Function", funcError);
                    return (data as NisabData) ?? null;
                }

                const latest = funcData?.latest;
                if (
                    latest &&
                    typeof latest.gold_price === 'number' &&
                    typeof latest.silver_price === 'number'
                ) {
                    return latest as NisabData;
                }
            } catch (err) {
                console.error("Unexpected error refreshing nisab from Edge Function", err);
            }

            return (data as NisabData) ?? null;
        },
        staleTime: 1000 * 60 * 60, // 1 hour
    });
}
