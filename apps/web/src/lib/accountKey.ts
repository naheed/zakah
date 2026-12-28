/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
/**
 * The one key that encrypts what a signed-in person saves to their account.
 *
 * Managed (default): the key is in the person's `user_profiles` row, which only they can read.
 * Recovery phrase: the row holds the key locked with 12 words that only the person has.
 *
 * Everything that writes a key to the server goes through this file, because replacing a key
 * makes all data saved with the old one unreadable.
 */
import { useSyncExternalStore } from 'react';
import { del, get, set } from 'idb-keyval';
import { supabase } from '@/integrations/supabase/runtimeClient';
import { generateDEK, generateRecoveryPhrase, unwrapDEK, wrapDEK, type PersistenceMode } from '@/lib/CryptoService';
import { exportKey, importKey } from '../../supabase/functions/_shared/savedData';

/** On a device where the person entered their phrase. Holds the owner too, because people share browsers. */
const DEVICE_KEY = 'zakat-account-key';

export type AccountKeyState =
    /** `isChosen`: the person decided to keep their data in the account. The key can exist before that, for a report. */
    | { state: 'ready'; key: CryptoKey; mode: PersistenceMode; isChosen: boolean }
    | { state: 'locked'; wrapped: string; mode: PersistenceMode }
    | { state: 'none' };

export class LockedError extends Error {
    constructor() { super('Enter your recovery phrase to open your saved data.'); }
}

interface Profile { managed_key: string | null; encrypted_master_key: string | null; persistence_mode: string | null }

const profiles = () => supabase.from('user_profiles');
const check = ({ error }: { error: { message: string } | null }) => {
    if (error) throw new Error(`Your encryption key could not be reached: ${error.message}`);
};

// Each part of the page reads the key itself, so it must hear when the key was unlocked or deleted
let version = 0;
const listeners = new Set<() => void>();
const changed = () => { version++; listeners.forEach(listener => listener()); };
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
/** Changes when saved data that could not be opened may now be readable, or the other way round. */
export const getAccountKeyVersion = () => version;
export const useAccountKeyVersion = () => useSyncExternalStore(subscribe, getAccountKeyVersion);

/**
 * Finds the account's key. Throws when the server can't be reached, which never means that there is no key.
 * Asks the server each time, because the key can change on another device.
 */
export async function loadAccountKey(userId: string): Promise<AccountKeyState> {
    const result = await profiles().select('managed_key, encrypted_master_key, persistence_mode').eq('id', userId).maybeSingle();
    check(result);
    const profile = result.data as Profile | null;
    const usesPhrase = profile?.encrypted_master_key && !(profile.managed_key && profile.persistence_mode === 'managed');

    if (profile?.managed_key && !usesPhrase) {
        return { state: 'ready', key: await importKey(profile.managed_key), mode: 'managed', isChosen: !!profile.persistence_mode };
    }
    if (usesPhrase) {
        const device = await get<{ userId: string; key: string; wrapped: string }>(DEVICE_KEY);
        if (device?.userId === userId && device.wrapped === profile.encrypted_master_key) {
            return { state: 'ready', key: await importKey(device.key), mode: 'sovereign', isChosen: true };
        }
        return { state: 'locked', wrapped: profile.encrypted_master_key!, mode: 'sovereign' };
    }
    return { state: 'none' };
}

/** The key to save with. Makes one if the account has none. Two devices that do so at once end up with the same key. */
export async function getAccountKey(userId: string, { isChoice = true } = {}): Promise<CryptoKey> {
    let found = await loadAccountKey(userId);
    if (found.state === 'none') {
        const created = { managed_key: await exportKey(await generateDEK()), ...(isChoice && { persistence_mode: 'managed' }) };
        check(await profiles().upsert({ id: userId, ...created }, { onConflict: 'id', ignoreDuplicates: true }));
        // The profile can exist without a key
        check(await profiles().update(created).eq('id', userId).is('managed_key', null).is('encrypted_master_key', null));
        found = await loadAccountKey(userId);
    }
    if (found.state === 'locked') throw new LockedError();
    if (found.state === 'none') throw new Error('Your encryption key could not be saved.');
    return found.key;
}

/** The person chose to keep their data in the account. Makes the key if there is none. */
export async function chooseAccount(userId: string): Promise<void> {
    await getAccountKey(userId);
    check(await profiles().update({ persistence_mode: 'managed' }).eq('id', userId).is('persistence_mode', null));
}

export async function unlockAccountKey(userId: string, phrase: string): Promise<CryptoKey> {
    const found = await loadAccountKey(userId);
    if (found.state === 'none') throw new Error('No encrypted key found');
    if (found.state === 'ready') return found.key;
    const key = await unwrapDEK(found.wrapped, phrase);
    await set(DEVICE_KEY, { userId, key: await exportKey(key), wrapped: found.wrapped });
    changed();
    return key;
}

/**
 * Locks the same key with a new recovery phrase. The account keeps working without the phrase until
 * `finish`, so closing the window before writing the words down loses nothing.
 */
export async function startRecoveryPhrase(userId: string): Promise<{ phrase: string; finish: () => Promise<void> }> {
    const key = await getAccountKey(userId);
    const managed = await exportKey(key);
    const phrase = generateRecoveryPhrase();
    const wrapped = await wrapDEK(key, phrase);
    return {
        phrase,
        finish: async () => {
            // Only while the account still has the key that this phrase locks
            const result = await profiles().update({ encrypted_master_key: wrapped, managed_key: null, persistence_mode: 'sovereign' })
                .eq('id', userId).eq('managed_key', managed).select('id');
            check(result);
            if (result.data?.length !== 1) throw new Error('Your encryption key changed. Please try again.');
            await set(DEVICE_KEY, { userId, key: managed, wrapped });
        },
    };
}

/** Removes the key from this device, at sign-out. */
export async function forgetAccountKey(): Promise<void> {
    await del(DEVICE_KEY);
}

/** Removes the key for good. Only for when everything saved with it has been deleted. */
export async function deleteAccountKey(userId: string): Promise<void> {
    check(await profiles().update({ encrypted_master_key: null, managed_key: null, persistence_mode: null }).eq('id', userId));
    await forgetAccountKey();
    changed();
}
