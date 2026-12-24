/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

import { GOLD_PRICE_PER_OUNCE, GRAMS_PER_OUNCE, SILVER_PRICE_PER_OUNCE } from '@zakatflow/core';
import { getSupabase } from './supabase.js';

/** Gold and silver prices in USD per troy ounce. */
export interface MetalPrices {
    gold: number;
    silver: number;
    /** UTC date the prices are from (YYYY-MM-DD), or null for the built-in fallback. */
    asOf: string | null;
}

const REFRESH_MS = 60 * 60 * 1000;
const RETRY_MS = 60 * 1000;
const TIMEOUT_MS = 3000;
/** Covers weekends and market holidays. */
const STALE_AFTER_MS = 7 * 24 * 60 * 60 * 1000;

const FALLBACK: MetalPrices = {
    gold: GOLD_PRICE_PER_OUNCE,
    silver: SILVER_PRICE_PER_OUNCE,
    asOf: null,
};

let current = FALLBACK;
let refreshAt = 0;

async function fetchLatest(): Promise<MetalPrices | null> {
    const supabase = getSupabase();
    if (!supabase) return null;

    const { data, error } = await supabase
        .from('nisab_values')
        .select('date, gold_price, silver_price')
        .lte('date', new Date().toISOString().slice(0, 10))
        .order('date', { ascending: false })
        .limit(1)
        .abortSignal(AbortSignal.timeout(TIMEOUT_MS))
        .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return null;

    const gold = Number(data.gold_price);
    const silver = Number(data.silver_price);
    if (!(gold > 0 && silver > 0)) throw new Error('Invalid price row');
    return { gold, silver, asOf: String(data.date) };
}

/**
 * Latest prices from the table the web app uses, cached for an hour.
 * If they can't be fetched, returns the last known prices, or the built-in ones.
 */
export async function getMetalPrices(): Promise<MetalPrices> {
    if (Date.now() < refreshAt) return current;
    try {
        const latest = await fetchLatest();
        if (latest) current = latest;
        refreshAt = Date.now() + (latest ? REFRESH_MS : RETRY_MS);
    } catch (e) {
        console.error('[Prices] Could not fetch metal prices:', (e as Error).message);
        refreshAt = Date.now() + RETRY_MS;
    }
    return current;
}

export const perGram = (perOunce: number): number => perOunce / GRAMS_PER_OUNCE;

/** Shared by text summaries and the embedded cards. */
export function priceFreshness(asOf: string | null): 'current' | 'stale' | 'fallback' {
    if (!asOf) return 'fallback';
    const age = Date.now() - Date.parse(asOf);
    return age >= 0 && age <= STALE_AFTER_MS ? 'current' : 'stale';
}

/** One line telling the reader which prices were used and how current they are. */
export function describePrices({ gold, silver, asOf }: MetalPrices): string {
    const prices = `Gold $${gold.toFixed(2)}/oz, Silver $${silver.toFixed(2)}/oz`;
    const freshness = priceFreshness(asOf);
    if (freshness === 'fallback') return `${prices} (approximate built-in prices; current prices are unavailable)`;
    if (freshness === 'stale') {
        return `${prices} (OUT OF DATE: from ${asOf} UTC. Today's prices and Nisab may differ a lot; tell the user to check current prices)`;
    }
    return `${prices} (as of ${asOf} UTC, updated daily)`;
}

/** Reset the cache (used for testing). */
export function resetPrices(): void {
    current = FALLBACK;
    refreshAt = 0;
}
