// AGPL-3.0-or-later
import { DEFAULT_METHOD } from "@zakatflow/core";
import { v4 as uuidv4 } from 'uuid';
import type { MetalPrices } from '../prices.js';
import type { DetailField } from './coverage.js';
import type { MADHAB_IDS } from '../tools/financial_input.js';

type Method = (typeof MADHAB_IDS)[number];

export const SESSION_ASSET_ORDER = ['cash', 'gold', 'silver', 'stocks', 'retirement', 'loans'] as const;
export type SessionAssetType = typeof SESSION_ASSET_ORDER[number];

export interface ZakatSessionState {
    id: string;
    revision: number;
    lastUpdated: number;
    madhab: Method;
    /** The currency of every balance. Unset means none was given, so the default is assumed. */
    currency?: string;
    balances: Record<SessionAssetType, number>;
    review: Partial<Record<SessionAssetType, 'reviewed' | 'skipped'>>;
    over_59_half?: boolean;
    first_retirement_access_year?: boolean;
    // Purity of all gold_grams. Unset means pure gold is assumed.
    gold_karat?: number;
    // Signed changes for existing widget clients. Periodically compact to current balances.
    assets: { type: SessionAssetType; amount: number }[];
    // Nonzero amounts beyond the six categories, by calculate_zakat field.
    details: Partial<Record<DetailField, number>>;
    // Details the user said are not already part of a basic balance.
    separate: DetailField[];
    // The last revision returned by finish, so the same balances are not confirmed twice.
    finishedRevision?: number;
    // The optional question about anything else has been returned once, or the user asked to finish.
    offeredMore?: boolean;
    // Prices behind the subtotal returned for this revision, so the next correction is compared with that subtotal.
    prices?: MetalPrices;
}

/** The answer to an edit that was based on older balances */
export const STALE_REVISION = "This session changed. Review its latest balances and confirm your edit before trying again.";

export const SESSION_TTL_MS = 30 * 60 * 1000;
export const MAX_SESSIONS = 1000;
const MAX_ENTRIES = 64;

const sessions = new Map<string, ZakatSessionState>();

function pruneExpired(now = Date.now()): void {
    for (const [id, session] of sessions) {
        if (now - session.lastUpdated >= SESSION_TTL_MS) sessions.delete(id);
    }
}

export const SessionStore = {
    create: (madhab: Method = DEFAULT_METHOD, currency?: string): ZakatSessionState => {
        const now = Date.now();
        pruneExpired(now);
        while (sessions.size >= MAX_SESSIONS) sessions.delete(sessions.keys().next().value!);

        const session: ZakatSessionState = {
            id: uuidv4(),
            revision: 0,
            lastUpdated: now,
            madhab,
            currency,
            balances: { cash: 0, gold: 0, silver: 0, stocks: 0, retirement: 0, loans: 0 },
            review: {},
            assets: [],
            details: {},
            separate: [],
        };
        sessions.set(session.id, session);
        return session;
    },

    get: (id: string): ZakatSessionState | undefined => {
        pruneExpired();
        return sessions.get(id);
    },

    // Compare-and-swap: no stale edits after a concurrent update or expiry.
    update: (next: ZakatSessionState): ZakatSessionState | undefined => {
        const now = Date.now();
        pruneExpired(now);
        if (sessions.get(next.id)?.revision !== next.revision) return undefined;
        const assets = next.assets.length <= MAX_ENTRIES ? next.assets : SESSION_ASSET_ORDER
            .filter(type => next.balances[type] > 0)
            .map(type => ({ type, amount: next.balances[type] }));
        const updated = { ...next, assets, revision: next.revision + 1, lastUpdated: now };
        sessions.delete(next.id);
        sessions.set(next.id, updated);
        return updated;
    },

    // Remembers what a response said. Not an edit, so the revision and the expiry stay the same.
    note: (session: ZakatSessionState, said: Pick<ZakatSessionState, 'finishedRevision' | 'offeredMore'>): void => {
        const stored = sessions.get(session.id);
        if (stored?.revision === session.revision) Object.assign(stored, said);
    },

    delete: (id: string): boolean => sessions.delete(id),
    size: (): number => {
        pruneExpired();
        return sessions.size;
    },
    clear: (): void => sessions.clear(),
};
