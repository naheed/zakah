/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
/**
 * Report links from AI assistants. A script in index.html takes the report out of the address before any other
 * script can read it, and keeps it in memory until it is opened here. Three kinds of link work:
 *
 * - `/?data=1#data=<day>.<point>.<encrypted report>`: the `report-link` function gives the key, until the link
 *   expires or someone turns it off. Browsers do not send the part after the # to a server.
 * - `/?data=1#data=<encoded report>`: from an MCP server that has no Supabase project.
 * - `/?data=<encoded report>`: every link made before encryption.
 *
 * `data=1` tells a link that lost the part after the # from the home page, and makes a browser load the page again
 * when the next link is opened in the same tab.
 */
import type { ZakatFormData } from '@zakatflow/core';
import { supabase } from '@/integrations/supabase/runtimeClient';
import { importSymmetricKey } from '@/lib/encryption';

declare global {
    interface Window {
        zakatReportLink?: string;
    }
}

/** What it takes to turn off an encrypted link. It does not open the report. */
export interface LinkRef {
    /** YYYY-MM-DD */
    day: string;
    point: string;
    /** The last day on which the link opens */
    lastDay: string;
}

export type LinkProblem = 'damaged' | 'expired' | 'off' | 'unreachable';
export type OpenedLink = { report: Partial<ZakatFormData>; ref?: LinkRef } | { problem: LinkProblem };

const DAMAGED: OpenedLink = { problem: 'damaged' };
const TIMEOUT_MS = 15_000;
const ENCRYPTED = /^(\d{4})(\d{2})(\d{2})\.([\w-]{43})\.([\w-]+)$/;

const askServer = (action: 'open' | 'turn-off', { day, point }: Pick<LinkRef, 'day' | 'point'>) =>
    supabase.functions.invoke('report-link', { body: { action, day, point }, signal: AbortSignal.timeout(TIMEOUT_MS) });

function parseReport(json: string): Partial<ZakatFormData> {
    const data: unknown = JSON.parse(json);
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Not a report');
    return data;
}

const toBytes = (text: string) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), char => char.charCodeAt(0));

/** Never logs why a link did not open, because the reason can hold the amounts. */
async function open(link: string): Promise<OpenedLink> {
    const [, year, month, date, point, encrypted] = ENCRYPTED.exec(link) ?? [];
    if (!encrypted) {
        try {
            return { report: parseReport(atob(link)) };
        } catch {
            return DAMAGED;
        }
    }

    const day = `${year}-${month}-${date}`;
    const { data, error } = await askServer('open', { day, point });
    if (error) return { problem: error.context?.status === 400 ? 'damaged' : 'unreachable' };
    if (data?.status === 'expired' || data?.status === 'off') return { problem: data.status };
    if (data?.status !== 'open') return DAMAGED;
    try {
        const key = await importSymmetricKey(data.key);
        // Every link has its own key, used once, so the IV is always zero
        const json = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(12) }, key, toBytes(encrypted));
        return { report: parseReport(new TextDecoder().decode(json)), ref: { day, point, lastDay: data.lastDay } };
    } catch {
        return DAMAGED;
    }
}

let opening: Promise<OpenedLink | null> | undefined;
let opened: OpenedLink | null = null;

/** The link that the page was opened with, or null without one. */
export function openReportLink(): Promise<OpenedLink | null> {
    const link = window.zakatReportLink;
    delete window.zakatReportLink;
    opening ??= link === undefined ? Promise.resolve(null) : open(link).then(result => (opened = result));
    return opening;
}

/** What `openReportLink` found, once. */
export function takeOpenedLink(): OpenedLink | null {
    const result = opened;
    opened = null;
    return result;
}

export async function turnOffLink(ref: LinkRef): Promise<boolean> {
    const { data, error } = await askServer('turn-off', ref);
    return !error && (data?.status === 'off' || data?.status === 'expired');
}
