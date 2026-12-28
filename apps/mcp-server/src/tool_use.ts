/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

/**
 * Counts how often each tool is used, as totals per day. What each count means: docs/analytics/METRIC_DICTIONARY.md.
 *
 *   1. Only totals leave this server, and only for the labels below. No call is logged by itself: the host's logs
 *      also hold the time and the address of each request, so a line per call would say what one person did.
 *   2. The totals wait in memory. They are sent with a later request, at most once a minute, and when Cloud Run stops
 *      the server. No answer waits for them.
 *   3. An estimate is never recorded: no amounts, method or conversation ID leave this server, in any form.
 *   4. The website's `count-tool-use` function accepts them, and stores nothing that is not on its list.
 */

import type { IncomingHttpHeaders } from 'node:http';
import type { Transport } from '@modelcontextprotocol/sdk/shared/transport.js';
import { detectSurface } from './client_source.js';
import { STALE_REVISION } from './session/store.js';
import { getSupabase } from './supabase.js';
import { NO_REPORT_LINK_NOTE } from './tools/report_link.js';

/** Every tool that can be counted. The function has the same list. */
export const COUNTED_TOOLS = [
    'calculate_zakat', 'compare_madhabs', 'parse_blob_input', 'start_session', 'add_asset', 'list_methodologies', 'get_nisab_info',
    'get_agent_protocol', 'get_market_prices', 'create_report_link', 'view_legal', 'delete_my_data',
];

/** Test copies, local servers and other people's deployments must not change our totals. */
const COUNTED_SERVICE = 'zakah-git';

/** Our own checks of the live server send `X-ZakatFlow-Eval: 1`, so that they are not counted as people. */
const countsUse = (headers: IncomingHttpHeaders = {}): boolean =>
    process.env.K_SERVICE === COUNTED_SERVICE && headers['x-zakatflow-eval'] !== '1';

const SEND_EVERY_MS = 60 * 1000;
const TIMEOUT_MS = 8000;

interface Count {
    event_date: string;
    surface: string;
    metric_name: 'tool_call' | 'tool_signal' | 'rate_limited';
    dim_1: string;
    dim_2: string;
    count: number;
    error_count: number;
    total_ms: number;
}

let waiting = new Map<string, Count>();
let sentAt = 0;
let sending: Promise<void> = Promise.resolve();

function add(count: Count): void {
    const key = [count.event_date, count.surface, count.metric_name, count.dim_1, count.dim_2].join(' ');
    const sum = waiting.get(key);
    if (!sum) {
        waiting.set(key, count);
        return;
    }
    sum.count += count.count;
    sum.error_count += count.error_count;
    sum.total_ms += count.total_ms;
}

const addOne = (surface: string, metric_name: Count['metric_name'], dim_1 = '', dim_2 = '', isError = false, ms = 0) =>
    add({ event_date: new Date().toISOString().slice(0, 10), surface, metric_name, dim_1, dim_2, count: 1, error_count: isError ? 1 : 0, total_ms: Math.round(ms) });

/** What we look at in a result: whether something is there, never what it is. */
interface ToolResult {
    isError?: boolean;
    content?: { text?: string }[];
    structuredContent?: {
        change?: unknown;
        handoff?: { possibleOverlaps?: unknown[] };
        calculationInput?: unknown;
        reportLink?: string;
        metalPrices?: { asOf: string | null };
    };
}

function readSignals({ isError, content, structuredContent: result }: ToolResult): string[] {
    if (isError) {
        const text = content?.[0]?.text;
        return text === STALE_REVISION ? ['stale_revision'] : text === NO_REPORT_LINK_NOTE ? ['no_report_link'] : [];
    }
    return [
        !!result?.change && 'correction',
        !!result?.handoff?.possibleOverlaps?.length && 'possible_overlap',
        !!result?.calculationInput && 'session_ready',
        result?.reportLink !== undefined && (result.reportLink.includes('#data=') ? 'report_link' : 'no_report_link'),
        result?.metalPrices?.asOf === null && 'fallback_prices',
    ].filter(signal => signal !== false);
}

/** Counts the tool calls in one request, once each has its answer. Call it before the transport is connected. */
export function countToolCalls(transport: Transport, body: unknown, headers: IncomingHttpHeaders): void {
    if (!countsUse(headers)) return;
    const startedAt = performance.now();
    const calls = new Map<unknown, string>();
    for (const message of [body].flat() as { id?: unknown; method?: unknown; params?: { name?: unknown } }[]) {
        const name = message?.method === 'tools/call' ? message.params?.name : undefined;
        if (typeof name === 'string' && COUNTED_TOOLS.includes(name)) calls.set(message.id, name);
    }
    if (calls.size === 0) return;
    void sendCounts();

    const surface = detectSurface(headers);
    const send = transport.send.bind(transport);
    transport.send = (message, options) => {
        const { id, result, error } = message as { id?: unknown; result?: ToolResult; error?: unknown };
        const tool = calls.get(id);
        if (tool && (result || error)) {
            calls.delete(id);
            const status = !error && !result?.isError ? 'ok'
                : result?.content?.[0]?.text?.includes('Input validation error') ? 'validation_error' : 'error';
            addOne(surface, 'tool_call', tool, status, status === 'error', performance.now() - startedAt);
            for (const signal of readSignals(result ?? {})) addOne(surface, 'tool_signal', signal, tool);
        }
        return send(message, options);
    };
}

export function countRateLimit(headers: IncomingHttpHeaders): void {
    if (countsUse(headers)) addOne(detectSurface(headers), 'rate_limited');
}

async function send(counts: Count[]): Promise<void> {
    const supabase = getSupabase();
    if (!supabase) return;
    try {
        const { error } = await supabase.functions.invoke('count-tool-use', { body: { counts }, signal: AbortSignal.timeout(TIMEOUT_MS) });
        if (!error) return;
        console.error('[Tool use] Could not send the counts:', error.message);
        // The function answered that nothing was added. Without an answer, sending them again could count them twice.
        if (error.name === 'FunctionsHttpError') counts.forEach(add);
    } catch (error) {
        console.error('[Tool use] Could not send the counts:', (error as Error).message);
    }
}

/** Sends what is waiting, if a minute has passed. `now` is for when the server stops. */
export function sendCounts({ now = false } = {}): Promise<void> {
    if (waiting.size > 0 && (now || Date.now() - sentAt >= SEND_EVERY_MS)) {
        sentAt = Date.now();
        const counts = [...waiting.values()];
        waiting = new Map();
        sending = Promise.all([sending, send(counts)]).then(() => {});
    }
    return sending;
}

/** Start again with nothing (used for testing). */
export function resetToolUse(): void {
    waiting = new Map();
    sentAt = 0;
    sending = Promise.resolve();
}
