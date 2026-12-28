/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

/**
 * Counts estimates made in AI assistants in the same usage totals as the website, through the same
 * `track-zakat-calculation` function.
 *
 *   1. Only totals leave this server, rounded: assets to $1,000 and zakat to $100.
 *   2. A one-way code stops a conversation from being counted twice in a day.
 *   3. The method and whether the nisab was reached go into totals for the month. They are never stored with the record.
 *   4. A failure is logged and never reaches the user.
 */

import { createHash, createHmac, randomBytes } from 'node:crypto';
import type { IncomingHttpHeaders } from 'node:http';
import { getSupabase } from './supabase.js';
import type { McpClientSource } from './tools/report_link.js';

/** Test copies, local servers and other people's deployments must not change the public totals. */
const COUNTED_SERVICE = 'zakah-git';

/** Our own checks of the live server send `X-ZakatFlow-Eval: 1`, so that they are not counted as people. */
export const countsUse = (headers: IncomingHttpHeaders = {}): boolean =>
    process.env.K_SERVICE === COUNTED_SERVICE && headers['x-zakatflow-eval'] !== '1';

/** Cloud Run can pause the server once it has answered, so an answer waits this long for the count. */
const MAX_WAIT_MS = 1500;

/** Never stored or sent. It keeps a code made from amounts from being guessed. */
const amountsKey = randomBytes(32);

const today = () => new Date().toISOString().slice(0, 10);

export interface Estimate {
    source: McpClientSource;
    /** `_meta` of the tool call. ChatGPT puts an anonymized conversation ID in it. */
    meta?: Record<string, unknown>;
    /** The amounts entered, without the methodology, so that comparing methods is not a new estimate. */
    input: Record<string, unknown>;
    /** Whether this replaces an earlier estimate, which has already been counted. */
    isCorrection?: boolean;
    /** Our own check of the live server */
    isTest?: boolean;
    /** In US dollars, whatever currency the estimate was in, because the totals add them up */
    totalAssets: number;
    zakatDue: number;
    /** Left out for a comparison, which is not a choice */
    methodology?: string;
    isAboveNisab: boolean;
}

/** One code per conversation and day, or per set of amounts and day if the assistant names no conversation. */
export function countingCode({ meta, input }: Pick<Estimate, 'meta' | 'input'>): string {
    const conversation = meta?.['openai/session'];
    if (typeof conversation === 'string' && conversation) {
        return createHash('sha256').update(`${conversation}:${today()}`).digest('hex');
    }
    const amounts = Object.entries(input).filter(([, value]) => value !== undefined && value !== 0).sort(([a], [b]) => a.localeCompare(b));
    return createHmac('sha256', amountsKey).update(`${JSON.stringify(amounts)}:${today()}`).digest('hex');
}

export const roundTo = (value: number, step: number): number => Math.round(value / step) * step;

/** Adds an estimate to the usage totals. Resolves within MAX_WAIT_MS and never rejects. */
export async function countEstimate(estimate: Estimate): Promise<void> {
    const { source, meta, isCorrection, isTest, totalAssets, zakatDue, methodology, isAboveNisab } = estimate;
    if (isTest || !countsUse() || totalAssets <= 0) return;
    // With a conversation ID, a correction already has the same code as the first estimate
    if (isCorrection && !meta?.['openai/session']) return;
    const supabase = getSupabase();
    if (!supabase) return;

    const sent = supabase.functions.invoke('track-zakat-calculation', {
        body: {
            sessionHash: countingCode(estimate),
            totalAssets: roundTo(totalAssets, 1000),
            zakatDue: roundTo(zakatDue, 100),
            source,
            methodology,
            isAboveNisab,
        },
    }).then(({ error }) => {
        if (error) console.error('[Analytics] Could not count an estimate:', error.message);
    }, (error: Error) => console.error('[Analytics] Could not count an estimate:', error.message));

    let timer: NodeJS.Timeout | undefined;
    await Promise.race([sent, new Promise<void>(resolve => { timer = setTimeout(resolve, MAX_WAIT_MS); })]);
    clearTimeout(timer);
}

/** For tool descriptions, so that counting is never a hidden side effect. */
export const COUNTING_NOTICE = "ZakatFlow adds an anonymized record to its usage statistics, normally once per conversation and day: total assets to the nearest $1,000 and zakat due to the nearest $100, both in US dollars, the date and time, the assistant used and a one-way code that prevents double counting. Apart from that record, it adds the method of an estimate and whether the nisab was reached to totals for the month. It does not save the exact amounts.";
