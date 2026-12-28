/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
/**
 * Sharing a report with one other person, such as a spouse.
 *
 * The share holds an encrypted copy of the report. Its key is only in the link that the owner sends, after the #,
 * which browsers do not send to a server. The recipient needs the link and a sign-in with the email address that
 * the owner entered. The owner keeps the key too, locked with their own, to show the link again and update the copy.
 */
import type { ZakatFormData } from '@zakatflow/core';
import { supabase } from '@/integrations/supabase/runtimeClient';
import { decryptData, encryptData, exportSymmetricKey, generateSymmetricKey, importSymmetricKey } from '@/lib/encryption';
import type { ReportPrices } from '@/lib/reportPrices';

export interface SharedCopy {
    name: string;
    formData: ZakatFormData;
    zakatDue: number;
    isAboveNisab: boolean;
    prices?: ReportPrices;
    /** When the owner last saved it */
    savedAt: string;
}

/** The owner's own encryption, from `useEncryptionKeys`. */
export interface OwnerKeys {
    encrypt: (data: unknown) => Promise<string | null>;
    decrypt: (text: string) => Promise<unknown | null>;
}

export interface Share {
    id: string;
    email: string;
    /** Missing when this browser can't open the key */
    link: string | null;
}

export interface ReceivedShare {
    id: string;
    from: string | null;
    isOwn: boolean;
    /** Missing without the link, or with a wrong one */
    report: SharedCopy | null;
}

interface ShareRow {
    id: string;
    owner_id: string;
    owner_email: string | null;
    shared_with_email: string;
    encrypted_form_data: string | null;
    encrypted_symmetric_key: string | null;
}

const shares = () => supabase.from('zakat_calculation_shares');

function check<T>({ data, error }: { data: T; error: { message: string } | null }): T {
    if (error) throw new Error(error.message);
    return data;
}

const toLinkText = (base64: string) => base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromLinkText = (text: string) => text.replace(/-/g, '+').replace(/_/g, '/');

const makeLink = (id: string, key: string) => `${window.location.origin}/shared/${id}#${toLinkText(key)}`;

const openOwnerKey = async (row: ShareRow, keys: OwnerKeys) =>
    row.encrypted_symmetric_key ? await keys.decrypt(row.encrypted_symmetric_key) as string | null : null;

const readShares = async (ownerId: string, calculationId: string) =>
    (check(await shares().select('*').eq('owner_id', ownerId).eq('calculation_id', calculationId)) ?? []) as unknown as ShareRow[];

export async function listShares(ownerId: string, calculationId: string, keys: OwnerKeys): Promise<Share[]> {
    const rows = await readShares(ownerId, calculationId);
    return Promise.all(rows.map(async row => {
        const key = await openOwnerKey(row, keys);
        return { id: row.id, email: row.shared_with_email, link: key && makeLink(row.id, key) };
    }));
}

/** Shares the report. Someone who already has it keeps the same link, if this browser can still open its key. */
export async function shareReport(owner: { id: string; email?: string }, calculationId: string, to: string, copy: SharedCopy, keys: OwnerKeys): Promise<void> {
    const email = to.trim().toLowerCase();
    if (email === owner.email?.toLowerCase()) throw new Error('This is your own email address.');
    const existing = (await readShares(owner.id, calculationId)).find(row => row.shared_with_email === email);
    const key = (existing && await openOwnerKey(existing, keys)) || await exportSymmetricKey(await generateSymmetricKey());
    const locked = await keys.encrypt(key);
    if (!locked) throw new Error('The report could not be encrypted.');
    const values = { encrypted_form_data: await encryptData(copy, await importSymmetricKey(key)), encrypted_symmetric_key: locked };
    check(existing
        ? await shares().update(values).eq('id', existing.id)
        : await shares().insert({ calculation_id: calculationId, owner_id: owner.id, owner_email: owner.email, shared_with_email: email, ...values }));
}

/** Gives everyone who has the report its new version. Throws if one of them still has the old one. */
export async function updateShares(ownerId: string, calculationId: string, copy: SharedCopy, keys: OwnerKeys): Promise<void> {
    let failed = 0;
    for (const row of await readShares(ownerId, calculationId)) {
        if (!row.encrypted_symmetric_key) continue; // From before copies were made, so there is nothing to update
        const key = await openOwnerKey(row, keys);
        if (!key) { failed++; continue; }
        const encrypted_form_data = await encryptData(copy, await importSymmetricKey(key));
        const { error } = await shares().update({ encrypted_form_data }).eq('id', row.id);
        if (error) failed++;
    }
    if (failed > 0) throw new Error(`${failed} shared copies could not be updated`);
}

/** Ends a share, for its owner and for the person who has it. */
export async function removeShare(id: string): Promise<void> {
    const removed = check(await shares().delete().eq('id', id).select('id'));
    // Without permission the database keeps the row and reports no error
    if (removed?.length !== 1) throw new Error('The share could not be removed');
}

async function open(row: ShareRow, userId: string): Promise<ReceivedShare> {
    const key = getSharedKeys()[row.id];
    let report: SharedCopy | null = null;
    if (key && row.encrypted_form_data) {
        try {
            report = await decryptData(row.encrypted_form_data, await importSymmetricKey(fromLinkText(key))) as SharedCopy;
        } catch {
            // A link that was cut off or changed. The page asks for the right one.
        }
    }
    return { id: row.id, from: row.owner_email, isOwn: row.owner_id === userId, report };
}

/** One shared report, or null when it is not shared with this person, or not any more. */
export async function readShare(id: string, userId: string): Promise<ReceivedShare | null> {
    const row = check(await shares().select('*').eq('id', id).maybeSingle()) as unknown as ShareRow | null;
    return row && open(row, userId);
}

/** What others shared with this person. The server returns only shares that they made or received. */
export async function listReceived(userId: string): Promise<ReceivedShare[]> {
    const rows = (check(await shares().select('*')) ?? []) as unknown as ShareRow[];
    return Promise.all(rows.filter(row => row.owner_id !== userId && row.encrypted_form_data).map(row => open(row, userId)));
}

/** The keys from the links that were opened in this browser, by share. A script in index.html also writes this. */
const SHARED_KEYS = 'zakat-shared-keys';

function getSharedKeys(): Record<string, string> {
    try {
        return JSON.parse(localStorage.getItem(SHARED_KEYS) ?? '{}');
    } catch {
        return {};
    }
}

export const keepSharedKey = (id: string, key: string) =>
    localStorage.setItem(SHARED_KEYS, JSON.stringify({ ...getSharedKeys(), [id]: key }));

export const forgetSharedKeys = () => localStorage.removeItem(SHARED_KEYS);

const RETURN_TO = 'zakat-after-sign-in';

/** Signing in always ends on the home page, so the page to go back to is kept in this tab. */
export const returnAfterSignIn = (path: string) => sessionStorage.setItem(RETURN_TO, path);

export const getReturnPath = () => sessionStorage.getItem(RETURN_TO);

export const clearReturnPath = () => sessionStorage.removeItem(RETURN_TO);
