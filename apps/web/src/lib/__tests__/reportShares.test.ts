/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { defaultFormData } from '@zakatflow/core';
import { beforeEach, expect, it, vi } from 'vitest';
import { FakeDatabase, SERVICE_KEY, createClient } from '../../../tests/edge-functions/fakes/supabase';
import { runtime } from '../../../tests/edge-functions/fakes/runtime';

vi.mock('@/integrations/supabase/runtimeClient', () => ({
    supabase: { from: (table: string) => createClient('', SERVICE_KEY).from(table) },
}));

import { decryptData, encryptData, generateSymmetricKey } from '../encryption';
import { keepSharedKey, listReceived, listShares, readShare, removeShare, shareReport, updateShares, type OwnerKeys, type SharedCopy } from '../reportShares';

const OWNER = { id: 'owner', email: 'owner@example.com' };
const copy: SharedCopy = {
    name: 'Our 2026 zakat', formData: { ...defaultFormData, checkingAccounts: 50432 }, zakatDue: 1261, isAboveNisab: true,
    prices: { gold: 3000, silver: 30, currency: 'USD', asOf: '2026-12-26' }, savedAt: '2026-12-26T10:00:00Z',
};
let db: FakeDatabase;
let keys: OwnerKeys;

const newKeys = async (): Promise<OwnerKeys> => {
    const key = await generateSymmetricKey();
    return { encrypt: data => encryptData(data, key), decrypt: text => decryptData(text, key).catch(() => null) };
};
const rows = () => db.rows('zakat_calculation_shares');
const share = async (email = 'Spouse@Example.com ') => {
    await shareReport(OWNER, 'report-1', email, copy, keys);
    return (await listShares(OWNER.id, 'report-1', keys)).find(({ email: to }) => to === email.trim().toLowerCase())!;
};
/** Opens a link as the page does */
const openLink = (link: string) => {
    const { pathname, hash } = new URL(link);
    const id = pathname.replace('/shared/', '');
    keepSharedKey(id, hash.slice(1));
    return id;
};

beforeEach(async () => {
    db = runtime.database = new FakeDatabase();
    localStorage.clear();
    keys = await newKeys();
});

it('the link opens every amount for the person it was shared with', async () => {
    const { link, email } = await share();
    expect(email).toBe('spouse@example.com');
    const id = openLink(link!);
    expect(await readShare(id, 'spouse')).toEqual({ id, from: OWNER.email, isOwn: false, report: copy });
    expect(await listReceived('spouse')).toEqual([{ id, from: OWNER.email, isOwn: false, report: copy }]);
    expect(await listReceived(OWNER.id)).toEqual([]);
});

it('the server gets neither the report nor a key that opens it', async () => {
    const { link } = await share();
    const key = new URL(link!).hash.slice(1);
    const stored = JSON.stringify(rows());
    expect(stored).not.toMatch(/Our 2026|50432|1261/);
    expect(stored).not.toContain(key);
    expect(stored).not.toContain(key.replace(/-/g, '+').replace(/_/g, '/'));
});

it('without the link, or with a broken one, there is a share but no report', async () => {
    const { link } = await share();
    const { id } = rows()[0] as { id: string };
    expect(await readShare(id, 'spouse')).toMatchObject({ from: OWNER.email, report: null });
    openLink(link!.slice(0, -5));
    expect(await readShare(id, 'spouse')).toMatchObject({ report: null });
});

it('a changed report reaches everyone who has it, through the same link', async () => {
    const links = [(await share()).link!, (await share('sister@example.com')).link!];
    expect(links[0].split('#')[1]).not.toBe(links[1].split('#')[1]);
    await updateShares(OWNER.id, 'report-1', { ...copy, zakatDue: 99 }, keys);
    for (const link of links) expect((await readShare(openLink(link), 'x'))?.report?.zakatDue).toBe(99);
});

it('says when a shared copy could not be updated, and a new link then works', async () => {
    const { link } = await share();
    keys = await newKeys(); // Another browser of the owner
    await expect(updateShares(OWNER.id, 'report-1', copy, keys)).rejects.toThrow('1 shared copies');
    expect((await listShares(OWNER.id, 'report-1', keys))[0].link).toBeNull();
    const again = await share();
    expect(rows()).toHaveLength(1);
    expect(again.link).not.toBe(link);
    expect((await readShare(openLink(again.link!), 'spouse'))?.report).toEqual(copy);
});

it('sharing twice with one person keeps their link', async () => {
    const { link } = await share();
    expect((await share()).link).toBe(link);
    expect(rows()).toHaveLength(1);
});

it('a share from before copies were made is not shown to the recipient, and does not stop saving', async () => {
    rows().push({ id: 'old', calculation_id: 'report-1', owner_id: OWNER.id, shared_with_email: 'spouse@example.com', encrypted_form_data: null, encrypted_symmetric_key: null });
    expect(await listReceived('spouse')).toEqual([]);
    await updateShares(OWNER.id, 'report-1', copy, keys);
    const { link } = await share();
    expect((await readShare(openLink(link!), 'spouse'))?.report).toEqual(copy);
});

it('refuses the own address, and reports a share that could not be made or removed', async () => {
    await expect(shareReport(OWNER, 'report-1', ' OWNER@example.com', copy, keys)).rejects.toThrow('your own');
    db.failing.add('insert zakat_calculation_shares');
    await expect(shareReport(OWNER, 'report-1', 'spouse@example.com', copy, keys)).rejects.toThrow();
    await expect(removeShare('not-there')).rejects.toThrow();
});
