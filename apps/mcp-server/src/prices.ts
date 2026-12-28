/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

import { GRAMS_PER_OUNCE } from '@zakatflow/core';
import { z } from 'zod';
import { countryOf, CURRENCIES, DEFAULT_CURRENCY, formatMoney } from './currency.js';
import { getSupabase } from './supabase.js';

/** Gold and silver prices per troy ounce in one currency. */
export interface MetalPrices {
    gold: number;
    silver: number;
    /** UTC date the prices are from (YYYY-MM-DD), or null for the built-in fallback. */
    asOf: string | null;
    /** ISO 4217 code. Left out means US dollars. */
    currency?: string;
}

/** The prices as the tools return them. */
export const metalPricesSchema = z.object({
    gold: z.number(),
    silver: z.number(),
    asOf: z.string().nullable(),
    currency: z.string().optional(),
});

const REFRESH_MS = 60 * 60 * 1000;
const RETRY_MS = 60 * 1000;
const TIMEOUT_MS = 3000;
/** Covers weekends and market holidays. */
const STALE_AFTER_MS = 7 * 24 * 60 * 60 * 1000;
/** Quotes in one currency can fail while the dollar prices are saved, so its last prices may be some days back. */
const ROWS = 7;

interface PriceRow {
    date: string;
    gold_price: number | string;
    silver_price: number | string;
    /** The same prices in other currencies, by lowercase code. */
    meta?: Record<string, unknown> | null;
}

const fallback = (currency: string): MetalPrices => {
    const { gold, silver } = countryOf(currency).currency.backup_prices;
    return { gold, silver, asOf: null, currency };
};

let current = new Map<string, MetalPrices>();
let refreshAt = 0;

function read(prices: unknown, date: string, currency: string): MetalPrices | undefined {
    const { gold_price, silver_price } = (prices ?? {}) as Partial<PriceRow>;
    const gold = Number(gold_price);
    const silver = Number(silver_price);
    return gold > 0 && silver > 0 ? { gold, silver, asOf: String(date), currency } : undefined;
}

/** The newest prices in each currency. Never converted, because the website uses these same prices. */
async function fetchLatest(): Promise<Map<string, MetalPrices>> {
    const supabase = getSupabase();
    if (!supabase) return new Map();

    const { data, error } = await supabase
        .from('nisab_values')
        .select('date, gold_price, silver_price, meta')
        .lte('date', new Date().toISOString().slice(0, 10))
        .order('date', { ascending: false })
        .limit(ROWS)
        .abortSignal(AbortSignal.timeout(TIMEOUT_MS));
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as PriceRow[];
    if (rows.length && !read(rows[0], rows[0].date, 'USD')) throw new Error('Invalid price row');

    return new Map(CURRENCIES.flatMap(currency => {
        for (const row of rows) {
            const prices = read(currency === 'USD' ? row : row.meta?.[currency.toLowerCase()], row.date, currency);
            if (prices) return [[currency, prices] as const];
        }
        return [];
    }));
}

/**
 * Latest prices from the table the web app uses, cached for an hour.
 * If they can't be fetched, returns the last known prices, or the built-in ones.
 */
export async function getMetalPrices(currency = DEFAULT_CURRENCY): Promise<MetalPrices> {
    if (Date.now() >= refreshAt) {
        try {
            const latest = await fetchLatest();
            current = new Map([...current, ...latest]);
            refreshAt = Date.now() + (latest.size ? REFRESH_MS : RETRY_MS);
        } catch (e) {
            console.error('[Prices] Could not fetch metal prices:', (e as Error).message);
            refreshAt = Date.now() + RETRY_MS;
        }
    }
    return current.get(currency) ?? fallback(currency);
}

/** Our usage totals are in dollars. Gold costs the same everywhere, so its two prices give the exchange rate, as on the website. */
export async function toDollars(amount: number, { gold, currency = 'USD' }: MetalPrices): Promise<number> {
    return currency === 'USD' ? amount : amount * ((await getMetalPrices('USD')).gold / gold);
}

export const perGram = (perOunce: number): number => perOunce / GRAMS_PER_OUNCE;

/** Shared by text summaries and the embedded cards. */
export function priceFreshness(asOf: string | null): 'current' | 'stale' | 'fallback' {
    if (!asOf) return 'fallback';
    const age = Date.now() - Date.parse(asOf);
    return age >= 0 && age <= STALE_AFTER_MS ? 'current' : 'stale';
}

/** One line telling the reader which prices were used and how current they are. */
export function describePrices({ gold, silver, asOf, currency }: MetalPrices): string {
    const show = (price: number) => formatMoney(price, currency, { fixed: true });
    const prices = `Gold ${show(gold)}/oz, Silver ${show(silver)}/oz`;
    const freshness = priceFreshness(asOf);
    if (freshness === 'fallback') return `${prices} (approximate built-in prices; current prices are unavailable)`;
    if (freshness === 'stale') {
        return `${prices} (OUT OF DATE: from ${asOf} UTC. Today's prices and Nisab may differ a lot; tell the user to check current prices)`;
    }
    return `${prices} (as of ${asOf} UTC, updated daily)`;
}

/** Reset the cache (used for testing). */
export function resetPrices(): void {
    current = new Map();
    refreshAt = 0;
}
