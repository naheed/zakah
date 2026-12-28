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
 * usePrivacyVault - React Hook for the Privacy Vault
 * 
 * Manages vault lifecycle:
 * - Loading state (checking for cached DEK)
 * - Unlocked state (ready for encrypt/decrypt)
 * - Needs phrase state (recovery required)
 * - Needs setup state (first time user)
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '@/hooks/useAuth';
import {
    vault,
    generateRecoveryPhrase,
    getCachedDEK,
    wrapDEK,
    getLocalWrappedDEK,
    storeLocalWrappedDEK,
    getPersistenceMode,
    setPersistenceMode,
    clearVault,
    type PersistenceMode,
} from '@/lib/CryptoService';
import { chooseAccount, deleteAccountKey, getAccountKey, loadAccountKey, startRecoveryPhrase, unlockAccountKey, useAccountKeyVersion } from '@/lib/accountKey';

// ============================================================================
// Types
// ============================================================================

export type VaultStatus =
    | 'loading'
    | 'unlocked'
    | 'needs_phrase'
    | 'needs_setup'
    | 'unavailable'; // The account's key could not be reached

export interface VaultState {
    status: VaultStatus;
    persistenceMode: PersistenceMode;
}

export interface UsePrivacyVaultReturn {
    // State
    status: VaultStatus;
    persistenceMode: PersistenceMode;
    isUnlocked: boolean;

    /** This device's key can also be opened with a recovery phrase. */
    hasDevicePhrase: boolean;

    // Actions
    initializeVault: (mode: PersistenceMode) => Promise<{ phrase?: string; finish?: () => Promise<void> }>;
    /** Makes a phrase for the key on this device. It takes effect with `finish`. */
    startDevicePhrase: () => Promise<{ phrase: string; finish: () => Promise<void> }>;
    unlockVault: (phrase?: string) => Promise<void>;
    lockVault: () => Promise<void>;
    resetVault: () => Promise<void>;

    // Crypto operations (only available when unlocked)
    encrypt: (plaintext: string) => Promise<string>;
    decrypt: (jwe: string) => Promise<string>;
}

// ============================================================================
// Hook Implementation
// ============================================================================

export function usePrivacyVault(): UsePrivacyVaultReturn {
    const { user, loading: authLoading } = useAuth();
    // Refreshing the session makes a new user object. Starting over then would close the page a person is working on.
    const userId = user?.id;
    const keyVersion = useAccountKeyVersion();
    const [status, setStatus] = useState<VaultStatus>('loading');
    const [persistenceMode, setPersistenceModeState] = useState<PersistenceMode>(null);
    const [wrappedDEK, setWrappedDEK] = useState<string | null>(null);

    // -------------------------------------------------------------------------
    // Initialization: Check vault state on mount
    // -------------------------------------------------------------------------
    useEffect(() => {
        // Until it is known who is here, a signed-in person would be asked to set up again
        if (authLoading) return;
        let current = true;

        async function checkVaultState() {
            setStatus('loading');

            try {
                // The vault itself is for data kept in this browser. A key from an earlier visit opens it.
                const restored = await vault.restoreFromCache();
                const mode = await getPersistenceMode();
                if (!current) return;

                // Signed in: the account decides, also on a device that has never seen this account
                if (userId && mode !== 'local') {
                    const account = await loadAccountKey(userId);
                    if (!current) return;
                    if (account.state === 'locked') {
                        setPersistenceModeState(account.mode);
                        setStatus('needs_phrase');
                        return;
                    }
                    // A key that was made to save a report leaves the choice of where to keep the rest open
                    if (account.state === 'ready' && (account.isChosen || mode)) {
                        if (!restored) await vault.openForDevice();
                        await setPersistenceMode(account.mode);
                        if (!current) return;
                        setPersistenceModeState(account.mode);
                        setStatus('unlocked');
                        return;
                    }
                }

                setPersistenceModeState(mode);
                const wrapped = !userId || mode === 'local' ? await getLocalWrappedDEK() : null;
                if (!current) return;
                setWrappedDEK(wrapped);
                // Someone who used this device as a guest still chooses where to keep data after signing in
                if (restored && (mode || !userId)) {
                    setStatus('unlocked');
                    return;
                }
                setStatus(wrapped ? 'needs_phrase' : 'needs_setup');
            } catch (error) {
                if (!current) return;
                console.error('[PrivacyVault] Initialization error:', error);
                // Setting up again could replace a key that is only out of reach
                setStatus(userId ? 'unavailable' : 'needs_setup');
            }
        }

        checkVaultState();
        return () => { current = false; };
    }, [userId, authLoading, keyVersion]);

    // -------------------------------------------------------------------------
    // Initialize a new vault
    // -------------------------------------------------------------------------
    const initializeVault = useCallback(async (mode: PersistenceMode): Promise<{ phrase?: string; finish?: () => Promise<void> }> => {
        if (!mode) throw new Error('Persistence mode is required');

        // Signed in: use the account's key, which this never replaces
        if (userId && mode !== 'local') {
            const openAs = async (accountMode: PersistenceMode) => {
                if (!vault.isUnlocked) await vault.openForDevice();
                await setPersistenceMode(accountMode);
                setPersistenceModeState(accountMode);
                setStatus('unlocked');
            };
            if (mode === 'sovereign') {
                const { phrase, finish } = await startRecoveryPhrase(userId);
                await openAs('managed');
                return { phrase, finish: async () => { await finish(); await openAs('sovereign'); } };
            }
            await chooseAccount(userId);
            await openAs('managed');
            return {};
        }

        // Kept on this device. An existing key stays, because it opens what is already saved here.
        await vault.openForDevice();
        if (!vault.isUnlocked) throw new Error('This browser could not keep the encryption key');
        // Only a signed-in person had a choice. A guest can still choose after signing in.
        if (userId) {
            await setPersistenceMode('local');
            setPersistenceModeState('local');
        }
        setStatus('unlocked');
        return {};
    }, [userId]);

    const startDevicePhrase = useCallback(async () => {
        await vault.openForDevice();
        const dek = await getCachedDEK();
        if (!dek) throw new Error('This browser could not keep the encryption key');
        const phrase = generateRecoveryPhrase();
        const wrapped = await wrapDEK(dek, phrase);
        return {
            phrase,
            finish: async () => {
                await storeLocalWrappedDEK(wrapped);
                setWrappedDEK(wrapped);
                setStatus('unlocked');
            },
        };
    }, []);

    // -------------------------------------------------------------------------
    // Unlock vault
    // -------------------------------------------------------------------------
    const unlockVault = useCallback(async (phrase?: string): Promise<void> => {
        if (userId && persistenceMode !== 'local') {
            if (phrase) await unlockAccountKey(userId, phrase);
            else await getAccountKey(userId);
            if (!vault.isUnlocked) await vault.openForDevice();
        } else {
            if (!phrase) throw new Error('Recovery phrase required');
            const wrapped = wrappedDEK ?? await getLocalWrappedDEK();
            if (!wrapped) throw new Error('No encrypted key found');
            await vault.unlock(wrapped, phrase);
        }

        setStatus('unlocked');
    }, [wrappedDEK, persistenceMode, userId]);

    // -------------------------------------------------------------------------
    // Lock vault (clear session)
    // -------------------------------------------------------------------------
    const lockVault = useCallback(async (): Promise<void> => {
        await vault.lock();
        // If managed, we effectively stay "unlocked" next time they load if logged in
        // But explicitly calling lock clears the memory.
        setStatus(persistenceMode === 'managed' ? 'loading' : 'needs_phrase');
    }, [persistenceMode]);

    // -------------------------------------------------------------------------
    // Reset vault (complete wipe)
    // -------------------------------------------------------------------------
    const resetVault = useCallback(async (): Promise<void> => {
        await clearVault();

        if (userId) await deleteAccountKey(userId);

        setPersistenceModeState(null);
        setWrappedDEK(null);
        setStatus('needs_setup');
    }, [userId]);

    // -------------------------------------------------------------------------
    // Encrypt/Decrypt (proxy to vault instance)
    // -------------------------------------------------------------------------
    const encrypt = useCallback(async (plaintext: string): Promise<string> => {
        if (status !== 'unlocked') {
            throw new Error('Vault is locked');
        }
        return vault.encrypt(plaintext);
    }, [status]);

    const decrypt = useCallback(async (jwe: string): Promise<string> => {
        if (status !== 'unlocked') {
            throw new Error('Vault is locked');
        }
        return vault.decrypt(jwe);
    }, [status]);

    // -------------------------------------------------------------------------
    // Return
    // -------------------------------------------------------------------------
    return useMemo(() => ({
        status,
        persistenceMode,
        isUnlocked: status === 'unlocked',
        hasDevicePhrase: wrappedDEK !== null,
        initializeVault,
        startDevicePhrase,
        unlockVault,
        lockVault,
        resetVault,
        encrypt,
        decrypt,
    }), [
        status,
        persistenceMode,
        wrappedDEK,
        initializeVault,
        startDevicePhrase,
        unlockVault,
        lockVault,
        resetVault,
        encrypt,
        decrypt,
    ]);
}
