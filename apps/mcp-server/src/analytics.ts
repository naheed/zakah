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
 *   3. A failure is logged and never reaches the user.
 */

import { createHash, createHmac, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { getSupabase } from './supabase.js';
import type { McpClientSource } from './tools/report_link.js';

/** Test copies, local servers and other people's deployments must not change the public totals. */
const COUNTED_SERVICE = 'zakah-git';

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
    /** Whether the user asked not to be counted. */
    declined?: boolean;
    /** Whether this replaces an earlier estimate, which has already been counted. */
    isCorrection?: boolean;
    totalAssets: number;
    zakatDue: number;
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
    const { source, meta, declined, isCorrection, totalAssets, zakatDue } = estimate;
    if (process.env.K_SERVICE !== COUNTED_SERVICE || declined || totalAssets <= 0) return;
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
        },
    }).then(({ error }) => {
        if (error) console.error('[Analytics] Could not count an estimate:', error.message);
    }, (error: Error) => console.error('[Analytics] Could not count an estimate:', error.message));

    let timer: NodeJS.Timeout | undefined;
    await Promise.race([sent, new Promise<void>(resolve => { timer = setTimeout(resolve, MAX_WAIT_MS); })]);
    clearTimeout(timer);
}

/** For tool descriptions, so that counting is never a hidden side effect. */
export const COUNTING_NOTICE = "ZakatFlow adds an anonymized, rounded total to its usage statistics and does not save the exact amounts. The user can decline this.";

export const notCounted = z.boolean().optional().describe("True once the user has asked not to be counted in ZakatFlow's anonymized usage statistics. It does not change the result.");
