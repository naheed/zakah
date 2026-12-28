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

/**
 * Opens Plaid Link, where a person signs in to their bank, and returns the balances and holdings as
 * statements. The server reads them once and then ends the connection. Nothing is saved here.
 */

import { useState, useCallback } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { getAccountKey } from '@/lib/accountKey';
import { getPersistenceMode } from '@/lib/CryptoService';
import { supabase } from '@/integrations/supabase/runtimeClient';
import { toStatements } from '@/lib/linkedStatements';
import type { NewStatement } from '@/lib/statements';
import { DEVICE_ONLY } from '@/hooks/useAssetPersistence';
import { trackEvent } from '@/lib/analytics';

/** Plaid shows only the companies that offer what we ask for, so a person says which kind theirs is. */
export type LinkKind = 'bank' | 'investments';

export type PlaidLinkStatus = 'idle' | 'loading_token' | 'ready' | 'open' | 'exchanging' | 'success' | 'error';

/** Plaid Link onSuccess metadata - institution info from Plaid SDK */
interface PlaidLinkMetadata {
    institution?: { name?: string; institution_id?: string };
}

/** Plaid Link onExit error - may have display_message */
interface PlaidLinkExitError {
    display_message?: string;
}

/** Plaid Link global, from the script that loadPlaid adds */
interface PlaidLinkCreator {
    create: (config: {
        token: string;
        onSuccess: (publicToken: string, metadata: PlaidLinkMetadata) => void;
        onExit: (err: PlaidLinkExitError | null) => void;
        onEvent?: (eventName: string, metadata: unknown) => void;
    }) => { open: () => void };
}

declare global {
    interface Window {
        Plaid?: PlaidLinkCreator;
    }
}

/** Loaded only for a person who links a bank, so that Plaid doesn't see everyone else. */
async function loadPlaid(): Promise<PlaidLinkCreator> {
    if (!window.Plaid) {
        await new Promise<void>((resolve) => {
            const script = document.createElement('script');
            script.src = 'https://cdn.plaid.com/link/v2/stable/link-initialize.js';
            script.onload = () => resolve();
            script.onerror = () => {
                script.remove();
                resolve();
            };
            document.head.append(script);
        });
    }
    if (!window.Plaid) throw new Error('Plaid could not be opened. Check whether something blocks cdn.plaid.com, such as an ad blocker.');
    return window.Plaid;
}

export function usePlaidLink() {
    const { user } = useAuth();
    const [status, setStatus] = useState<PlaidLinkStatus>('idle');
    const [error, setError] = useState<string | null>(null);

    const getAccessToken = useCallback(async () => {
        // First try getSession, then fallback to getUser for fresh token
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession();

        if (sessionError) {
            console.error('[Plaid] Session error:', sessionError);
            throw new Error(sessionError.message);
        }

        let token = sessionData.session?.access_token;

        // If no session token, try refreshing
        if (!token) {
            console.log('[Plaid] No session token, attempting refresh...');
            const { data: refreshData, error: refreshError } = await supabase.auth.refreshSession();
            if (refreshError) {
                console.error('[Plaid] Refresh error:', refreshError);
                throw new Error('Your session has expired. Please sign in again to connect your bank.');
            }
            token = refreshData.session?.access_token;
        }

        if (!token) {
            console.error('[Plaid] No access token available');
            throw new Error('Your session has expired. Please sign in again to connect your bank.');
        }

        return token;
    }, []);

    const invoke = useCallback(async (name: string, body: object) => {
        const { data, error } = await supabase.functions.invoke(name, { headers: { Authorization: `Bearer ${await getAccessToken()}` }, body });
        if (error || data?.error) throw new Error(data?.error ?? 'Your bank could not be reached. Please try again.');
        return data;
    }, [getAccessToken]);

    /** Returns the statements, or null if the person closed the window or something failed. */
    const openPlaidLink = useCallback(async (kind: LinkKind, { mustSave = false } = {}): Promise<NewStatement[] | null> => {
        setError(null);
        try {
            if (!user) throw new Error('Please sign in to link your bank.');
            if (mustSave) {
                // Before the bank is linked, because otherwise nothing could be saved afterwards
                if (await getPersistenceMode() === 'local') throw new Error(DEVICE_ONLY);
                await getAccountKey(user.id);
            }
            setStatus('loading_token');
            const [{ link_token: token }, plaid] = await Promise.all([invoke('plaid-link-token', { kind }), loadPlaid()]);

            setStatus('open');
            const chosen = await new Promise<{ publicToken: string; metadata: PlaidLinkMetadata } | null>((resolve, reject) => {
                plaid.create({
                    token,
                    onSuccess: (publicToken, metadata) => resolve({ publicToken, metadata }),
                    onExit: err => err ? reject(new Error(err.display_message || 'Your bank could not be linked.')) : resolve(null),
                }).open();
            });
            if (!chosen) {
                setStatus('idle');
                return null;
            }

            setStatus('exchanging');
            const { accounts, holdings } = await invoke('plaid-exchange-token', { public_token: chosen.publicToken, read_once: true });
            setStatus('success');
            // Never the bank's name: analytics must not learn where a person banks
            trackEvent('Plaid', 'plaid_investment_sync_success');
            return toStatements(accounts ?? [], holdings ?? [], chosen.metadata.institution?.name);
        } catch (err) {
            setStatus('error');
            setError(err instanceof Error ? err.message : 'Your bank could not be linked.');
            return null;
        }
    }, [invoke, user]);

    return { status, error, openPlaidLink, isLoading: status === 'loading_token' || status === 'exchanging' };
}
