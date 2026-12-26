/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
/**
 * Report links from AI assistants. A script in index.html takes the amounts out of the address before any other
 * script can read it, and keeps them in memory until the calculator has opened them. Two kinds of link work:
 *
 * - `/?data=1#data=<amounts>`: browsers do not send the part after the # to a server. The `data=1` tells a link
 *   that lost that part from the home page, and makes a browser load the page again for the next link.
 * - `/?data=<amounts>`: every link made so far.
 */
import type { ZakatFormData } from '@zakatflow/core';

declare global {
    interface Window {
        zakatReportLink?: string;
    }
}

export const hasReportLink = () => window.zakatReportLink !== undefined;

/** The amounts from the link that opened the page, or null without a link or with a damaged one. */
export function readReportLink(): Partial<ZakatFormData> | null {
    try {
        const data: unknown = JSON.parse(atob(window.zakatReportLink ?? ''));
        return data && typeof data === 'object' && !Array.isArray(data) ? data : null;
    } catch {
        return null; // Never log it, because it holds the amounts
    }
}

export const forgetReportLink = () => { delete window.zakatReportLink; };
