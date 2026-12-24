import { ZakatFormData, defaultFormData } from "@zakatflow/core";
import { v4 as uuidv4 } from 'uuid';

export type SessionAssetType = 'cash' | 'gold' | 'silver' | 'stocks' | 'retirement' | 'loans';

export interface SessionAssetEntry {
    type: SessionAssetType;
    amount: number;
}

export interface ZakatSessionState {
    id: string;
    formData: ZakatFormData;
    assets: SessionAssetEntry[];
    lastUpdated: number;
    /** Set once the user has said whether they are under 59½. */
    retirementAccessKnown?: boolean;
}

export const SESSION_TTL_MS = 30 * 60 * 1000;
export const MAX_SESSIONS = 1000;

// In-memory store (insertion order tracks oldest → newest)
const sessions = new Map<string, ZakatSessionState>();

function pruneExpired(now = Date.now()): void {
    for (const [id, session] of sessions) {
        if (now - session.lastUpdated > SESSION_TTL_MS) {
            sessions.delete(id);
        }
    }
}

export const SessionStore = {
    create: (): ZakatSessionState => {
        const now = Date.now();
        pruneExpired(now);

        while (sessions.size >= MAX_SESSIONS) {
            const oldestKey = sessions.keys().next().value;
            if (oldestKey === undefined) break;
            sessions.delete(oldestKey);
        }

        const id = uuidv4();
        const session: ZakatSessionState = {
            id,
            formData: { ...defaultFormData },
            assets: [],
            lastUpdated: now,
        };
        sessions.set(id, session);
        return session;
    },

    get: (id: string): ZakatSessionState | undefined => {
        const now = Date.now();
        pruneExpired(now);
        return sessions.get(id);
    },

    update: (
        id: string,
        updates: Partial<ZakatFormData>,
        assetEntry?: SessionAssetEntry
    ): ZakatSessionState | undefined => {
        const now = Date.now();
        pruneExpired(now);
        const session = sessions.get(id);
        if (!session) return undefined;

        session.formData = { ...session.formData, ...updates };
        if (assetEntry) {
            session.assets = [...session.assets, assetEntry];
        }
        session.lastUpdated = now;
        // Refresh insertion order so recently used sessions are evicted last
        sessions.delete(id);
        sessions.set(id, session);
        return session;
    },

    delete: (id: string): boolean => {
        return sessions.delete(id);
    },

    size: (): number => {
        pruneExpired();
        return sessions.size;
    },

    clear: (): void => {
        sessions.clear();
    },
};
