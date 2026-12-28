// @vitest-environment node
/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeDatabase, SERVICE_KEY, createClient } from '../../../tests/edge-functions/fakes/supabase';
import { runtime } from '../../../tests/edge-functions/fakes/runtime';
import { stored } from '../../test/fakeIdb';

vi.mock('idb-keyval', () => import('../../test/fakeIdb'));
vi.mock('@/integrations/supabase/runtimeClient', () => ({
    supabase: { from: (table: string) => createClient('', SERVICE_KEY).from(table) },
}));

import { chooseAccount, deleteAccountKey, forgetAccountKey, getAccountKey, loadAccountKey, startRecoveryPhrase, unlockAccountKey } from '../accountKey';
import { exportKey } from '../../../supabase/functions/_shared/savedData';

let db: FakeDatabase;
beforeEach(() => {
    stored.clear();
    db = runtime.database = new FakeDatabase();
});
const profile = () => db.rows('user_profiles')[0];
const text = async (userId = 'me') => exportKey(await getAccountKey(userId));
/** Another browser of the same person has none of this browser's storage. */
const otherDevice = () => stored.clear();

describe('the account key', () => {
    it('is made once, kept in the account, and is the same on every device', async () => {
        const first = await text();
        otherDevice();
        expect(await text()).toBe(first);
        expect(profile()).toMatchObject({ id: 'me', managed_key: first, persistence_mode: 'managed' });
    });

    it('is one key when two devices save for the first time at once', async () => {
        const keys = await Promise.all([text(), text(), text()]);
        expect(new Set([...keys, profile().managed_key])).toHaveProperty('size', 1);
        expect(db.rows('user_profiles')).toHaveLength(1);
    });

    it('is added to a profile that has none', async () => {
        db.rows('user_profiles').push({ id: 'me', managed_key: null, encrypted_master_key: null, persistence_mode: null });
        expect(await text()).toBe(profile().managed_key);
    });

    it('leaves the choice of where to keep data open when it is made for a report', async () => {
        const key = await exportKey(await getAccountKey('me', { isChoice: false }));
        expect(await loadAccountKey('me')).toMatchObject({ state: 'ready', isChosen: false });
        await chooseAccount('me');
        expect(await loadAccountKey('me')).toMatchObject({ state: 'ready', isChosen: true });
        expect(await text()).toBe(key);
    });

    it('differs between people', async () => {
        expect(await text('me')).not.toBe(await text('other'));
    });

    it('is not replaced when the server cannot be reached', async () => {
        const first = await text();
        db.failing.add('select user_profiles');
        await expect(loadAccountKey('me')).rejects.toThrow('could not be reached');
        await expect(getAccountKey('me')).rejects.toThrow('could not be reached');
        expect(profile().managed_key).toBe(first);
    });

    it.each(['upsert', 'update'])('is not used when saving it fails (%s)', async (step) => {
        db.failing.add(`${step} user_profiles`);
        await expect(getAccountKey('me')).rejects.toThrow('could not be reached');
    });

    it('is not used after it was deleted, also where it was used before', async () => {
        const first = await text();
        await deleteAccountKey('me');
        expect(await loadAccountKey('me')).toEqual({ state: 'none' });
        expect(await text()).not.toBe(first);
    });
});

describe('a recovery phrase', () => {
    it('changes nothing until the person has confirmed it', async () => {
        const key = await text();
        await startRecoveryPhrase('me');
        otherDevice();
        expect(await loadAccountKey('me')).toMatchObject({ state: 'ready', mode: 'managed' });
        expect(profile()).toMatchObject({ managed_key: key });
        expect(profile().encrypted_master_key).toBeUndefined();
    });

    it('locks the same key, which the server then no longer has', async () => {
        const key = await text();
        const { phrase, finish } = await startRecoveryPhrase('me');
        await finish();
        expect(profile()).toMatchObject({ managed_key: null, persistence_mode: 'sovereign' });
        expect(JSON.stringify(db.tables)).not.toContain(key);
        expect(await text()).toBe(key);

        otherDevice();
        expect(await loadAccountKey('me')).toMatchObject({ state: 'locked' });
        await expect(getAccountKey('me')).rejects.toThrow('Enter your recovery phrase');
        await expect(unlockAccountKey('me', 'abandon '.repeat(11) + 'about')).rejects.toThrow('Invalid recovery phrase');
        expect(await exportKey(await unlockAccountKey('me', phrase))).toBe(key);
        expect(await text()).toBe(key);
    });

    it('stays managed when it could not be saved', async () => {
        const key = await text();
        const { finish } = await startRecoveryPhrase('me');
        db.failing.add('update user_profiles');
        await expect(finish()).rejects.toThrow();
        expect(await text()).toBe(key);
    });

    it('is refused when the key was deleted on another device in the meantime', async () => {
        const { finish } = await startRecoveryPhrase('me');
        await deleteAccountKey('me');
        const next = await text();
        await expect(finish()).rejects.toThrow('changed');
        expect(profile()).toMatchObject({ managed_key: next, persistence_mode: 'managed' });
    });

    it('does not leave the key for the next person on this browser', async () => {
        const key = await text();
        const { finish } = await startRecoveryPhrase('me');
        await finish();
        expect(JSON.stringify([...stored])).toContain(key);
        await forgetAccountKey();
        expect(JSON.stringify([...stored])).not.toContain(key);
        expect(await loadAccountKey('me')).toMatchObject({ state: 'locked' });
    });

    it('is still needed when an older version left another key beside it', async () => {
        const { finish } = await startRecoveryPhrase('me');
        await finish();
        Object.assign(profile(), { managed_key: 'b2xk' });
        otherDevice();
        expect(await loadAccountKey('me')).toMatchObject({ state: 'locked' });
    });
});
