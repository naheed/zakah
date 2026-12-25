// @vitest-environment node
/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeDatabase, SERVICE_KEY, createClient, type Row } from '../../../tests/edge-functions/fakes/supabase';
import { runtime } from '../../../tests/edge-functions/fakes/runtime';
import { SAVED, SECRETS } from '../../../tests/edge-functions/savedRows';
import { stored } from '../../test/fakeIdb';

vi.mock('idb-keyval', () => import('../../test/fakeIdb'));
vi.mock('@/integrations/supabase/runtimeClient', () => ({
    supabase: { from: (table: string) => createClient('', SERVICE_KEY).from(table) },
}));

import { getAccountKey, startRecoveryPhrase, unlockAccountKey } from '../accountKey';
import { encryptEarlierData, openRows } from '../savedRows';
import { HIDDEN_COLUMNS, SAVED_TABLES, openRow, sealRow, type SavedTable } from '../../../supabase/functions/_shared/savedData';
import { encryptRow, type SavedDatabase } from '../../../supabase/functions/_shared/encryptOldRows';
import { generateDEK } from '../CryptoService';

let db: FakeDatabase;
let userId = '';
let count = 0;
const savedBy = (person: string) => JSON.parse(JSON.stringify(SAVED).replace(/user-me/g, person)) as typeof SAVED;
beforeEach(() => {
    stored.clear();
    db = runtime.database = new FakeDatabase();
    userId = `user-${++count}`; // Each test is a new sign-in
    db.tables = savedBy(userId);
    vi.spyOn(console, 'error').mockImplementation(() => {});
});
const everything = () => JSON.stringify(SAVED_TABLES.map(table => db.rows(table)));
/** What the person sees, without the payload. */
const opened = async (table: SavedTable) =>
    (await openRows(table, structuredClone(db.rows(table)), userId)).map(({ encrypted_payload: _payload, ...row }: Row) => row);
const original = (table: SavedTable) => savedBy(userId)[table].map(({ encrypted_payload: _payload, ...row }) => row);

describe('one row', () => {
    const row = { id: '1', amount: 1234.56, recipient_name: 'Jane زكاة', recipient_category: 'X', donation_date: '2026-02-01', notes: null };

    it('hides every value and gives it back', async () => {
        const key = await generateDEK();
        const sealed = await sealRow('donations', row, key);
        expect(sealed).toMatchObject({ id: '1', ...HIDDEN_COLUMNS.donations });
        expect(await openRow('donations', sealed, key)).toMatchObject(row);
    });

    it('cannot be opened with another key, after a change, or as another kind of row', async () => {
        const key = await generateDEK();
        const sealed = await sealRow('donations', row, key);
        await expect(openRow('donations', sealed, await generateDEK())).rejects.toThrow();
        await expect(openRow('zakat_years', sealed, key)).rejects.toThrow();
        const bytes = Buffer.from(sealed.encrypted_payload.slice(3), 'base64');
        bytes[20] ^= 1;
        await expect(openRow('donations', { ...sealed, encrypted_payload: `v1:${bytes.toString('base64')}` }, key)).rejects.toThrow();
    });

    it('looks different every time', async () => {
        const key = await generateDEK();
        expect((await sealRow('donations', row, key)).encrypted_payload).not.toBe((await sealRow('donations', row, key)).encrypted_payload);
    });
});

describe('rows from before encryption', () => {
    it('can be read as they are, without a key', async () => {
        for (const table of SAVED_TABLES) expect(await opened(table)).toEqual(original(table));
        expect(db.rows('user_profiles')).toEqual([]);
    });

    it('are encrypted after sign-in, and read the same afterwards', async () => {
        for (const secret of SECRETS) expect(everything()).toContain(secret);
        await encryptEarlierData(userId);
        for (const secret of SECRETS) expect(everything()).not.toContain(secret);
        for (const table of SAVED_TABLES) expect(await opened(table)).toEqual(original(table));
    });

    it('of another person are never touched, also when another tab signs in as them', async () => {
        // The shared client then sees their rows instead
        const theirs = structuredClone(SAVED);
        db.tables = structuredClone(SAVED);
        await encryptEarlierData(userId);
        for (const table of SAVED_TABLES) expect(db.rows(table)).toEqual(theirs[table]);
    });

    it('are encrypted once', async () => {
        await encryptEarlierData(userId);
        const before = everything();
        await encryptEarlierData(userId);
        expect(everything()).toBe(before);
    });

    it('are all found when there are more than one page', async () => {
        db.tables = { donations: Array.from({ length: 1203 }, (_, i) => ({ ...SAVED.donations[0], user_id: userId, id: String(i).padStart(5, '0') })) };
        await encryptEarlierData(userId);
        expect(db.rows('donations').filter(row => row.recipient_name !== '🔒')).toEqual([]);
    });

    it('stay readable when the key cannot be saved, and are tried again', async () => {
        db.failing.add('upsert user_profiles');
        await encryptEarlierData(userId);
        for (const table of SAVED_TABLES) expect(db.rows(table)).toEqual(savedBy(userId)[table]);
        db.failing.clear();
        await encryptEarlierData(userId);
        for (const secret of SECRETS) expect(everything()).not.toContain(secret);
    });

    it('stay as they are when one table fails, while the others are encrypted', async () => {
        db.failing.add('update donations');
        await encryptEarlierData(userId);
        expect(db.rows('donations')).toEqual(savedBy(userId).donations);
        expect(db.rows('zakat_years')[0]).toMatchObject(HIDDEN_COLUMNS.zakat_years);
    });

    it('do not overwrite a change that was saved in the meantime', async () => {
        const key = await getAccountKey(userId);
        const [read] = structuredClone(db.rows('donations'));
        const changed = await sealRow('donations', { ...read, amount: 999 }, key);
        Object.assign(db.rows('donations')[0], changed);
        await encryptRow(createClient('', SERVICE_KEY) as unknown as SavedDatabase, 'donations', read, key);
        expect(await opened('donations')).toEqual([expect.objectContaining({ amount: 999 })]);
    });

    it('keep an old payload that no readable value stands beside', async () => {
        const row = { id: '1', plaid_item_id: 'plaid-item-1', ...HIDDEN_COLUMNS.plaid_accounts, encrypted_payload: 'older-format' };
        db.tables = { plaid_items: SAVED.plaid_items.map(item => ({ ...item, user_id: userId })), plaid_accounts: [{ ...row }] };
        await encryptEarlierData(userId);
        expect(db.rows('plaid_accounts')).toEqual([row]);
    });
});

describe('with a recovery phrase on a new device', () => {
    it('says that the data is locked instead of showing less, and opens it with the phrase', async () => {
        await encryptEarlierData(userId);
        const { phrase, finish } = await startRecoveryPhrase(userId);
        await finish();
        stored.clear();
        await expect(opened('donations')).rejects.toThrow('Enter your recovery phrase');
        await unlockAccountKey(userId, phrase);
        expect(await opened('donations')).toEqual(original('donations'));
    });

    it('leaves readable rows alone until the phrase is entered', async () => {
        const { phrase, finish } = await startRecoveryPhrase(userId);
        await finish();
        stored.clear();
        await encryptEarlierData(userId);
        expect(await opened('donations')).toEqual(original('donations'));
        await unlockAccountKey(userId, phrase);
        await encryptEarlierData(userId);
        for (const secret of SECRETS) expect(everything()).not.toContain(secret);
    });
});

it('does not leave out a row that cannot be opened', async () => {
    await encryptEarlierData(userId);
    db.rows('donations').push({ ...(await sealRow('donations', SAVED.donations[0], await generateDEK())), id: 'other-key' });
    await expect(opened('donations')).rejects.toThrow();
});
