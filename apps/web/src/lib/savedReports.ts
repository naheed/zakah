/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
/**
 * How the Zakat reports in a person's account are encrypted.
 *
 * With the account's key, like their accounts and donations, so that a report opens on every device.
 * Until December 2026 each browser had a key of its own for reports. That key never left the browser, so it is
 * still used to read those reports, and to save one while the account's key is locked with a recovery phrase.
 * `moveReports` changes them to the account's key.
 */
import type { ZakatFormData } from '@zakatflow/core';
import { supabase } from '@/integrations/supabase/runtimeClient';
import type { Json, Tables } from '@/integrations/supabase/types';
import { LockedError, getAccountKey, loadAccountKey } from '@/lib/accountKey';
import { getPersistenceMode } from '@/lib/CryptoService';
import { decryptData, encryptData, generateSymmetricKey, retrieveSymmetricKey, storeSymmetricKey } from '@/lib/encryption';
import type { ReportPrices } from '@/lib/reportPrices';

/** `encryption_version` of a report. Earlier ones leave some columns readable. */
const BROWSER_KEY = 3;
const ACCOUNT_KEY = 4;

/** What stands in the columns whose real values are encrypted */
const HIDDEN = { name: '🔒', year_type: 'gregorian', year_value: 0, zakat_due: 0, is_above_nisab: false } as const;

export interface ReportContent {
    formData: ZakatFormData;
    name: string;
    zakatDue: number;
    isAboveNisab: boolean;
    yearType: 'lunar' | 'gregorian';
    yearValue: number;
    prices?: ReportPrices;
    /** When the person last saved it, if the row was only encrypted again after that */
    savedAt?: string;
}

export interface ReportKeys {
    /** Missing when the account has none yet, or when it is locked */
    account: CryptoKey | null;
    browser: CryptoKey | null;
}

type ReportRow = Tables<'zakat_calculations'>;

/** Throws when the account's key can't be reached, because reports would seem to be missing. */
export async function loadReportKeys(userId: string): Promise<ReportKeys> {
    const browser = await retrieveSymmetricKey();
    try {
        const found = await loadAccountKey(userId);
        return { browser, account: found.state === 'ready' ? found.key : null };
    } catch (error) {
        // Reports that are kept on this device don't need the account
        if (await getPersistenceMode() === 'local') return { browser, account: null };
        throw error;
    }
}

/** The keys, with the one to save with. Asks for the account's key each time, because it can change on another device. */
export async function getSavingKeys(userId: string): Promise<{ keys: ReportKeys; key: CryptoKey; version: number }> {
    let browser = await retrieveSymmetricKey();
    try {
        // Saving a report is not a choice of where to keep accounts and donations, so that is still asked
        const account = await getAccountKey(userId, { isChoice: false });
        return { keys: { account, browser }, key: account, version: ACCOUNT_KEY };
    } catch (error) {
        if (!(error instanceof LockedError)) throw error;
        if (!browser) await storeSymmetricKey(browser = await generateSymmetricKey());
        return { keys: { account: null, browser }, key: browser, version: BROWSER_KEY };
    }
}

/** Null when neither key opens it */
export async function openText(text: string, { account, browser }: ReportKeys): Promise<unknown | null> {
    for (const key of [account, browser]) {
        if (!key) continue;
        try {
            return await decryptData(text, key);
        } catch {
            // Encrypted with the other key, or in another browser
        }
    }
    return null;
}

/** The columns of a report that is encrypted with this key */
export const sealReport = async (content: ReportContent, key: CryptoKey, version: number) =>
    ({ ...HIDDEN, form_data: await encryptData(content, key) as unknown as Json, encryption_version: version });

/** Null when `decrypt` has no key that opens the report */
export async function openReport(row: ReportRow, decrypt: (text: string) => Promise<unknown | null>): Promise<ReportContent | null> {
    const version = row.encryption_version ?? 0;
    const content = version > 0 ? await decrypt(row.form_data as unknown as string) : row.form_data;
    if (!content) return null;
    const year = { yearType: row.year_type as ReportContent['yearType'], yearValue: row.year_value };
    // Version 3 encrypts everything, version 2 all but the year, version 1 only the answers, and version 0 nothing
    if (version >= 3) return content as ReportContent;
    if (version === 2) return { ...content as ReportContent, ...year };
    return { formData: content as unknown as ZakatFormData, name: row.name, zakatDue: row.zakat_due ?? 0, isAboveNisab: row.is_above_nisab ?? false, ...year };
}

/** Whether another browser may have the key. That browser moves the report when the person uses it. */
export const isInOtherBrowser = (row: ReportRow) => (row.encryption_version ?? 0) < ACCOUNT_KEY;

const read = async <T,>(query: PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> => {
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return data ?? [];
};

/**
 * Encrypts the reports that this browser can open with the account's key, and the keys of the copies that are shared.
 * Nothing is replaced before the result opens again, or after someone saved the row in the meantime.
 */
export async function moveReports(userId: string): Promise<void> {
    if (await getPersistenceMode() === 'local') return;
    const reports = await read(supabase.from('zakat_calculations').select('*').eq('user_id', userId).lt('encryption_version', ACCOUNT_KEY));
    const shares = await read(supabase.from('zakat_calculation_shares').select('*').eq('owner_id', userId));
    if (reports.length === 0 && shares.length === 0) return;
    const keys = await loadReportKeys(userId);
    let { account } = keys;

    for (const row of reports) {
        const content = await openReport(row, text => openText(text, keys));
        if (!content) continue;
        account ??= await getAccountKey(userId, { isChoice: false });
        // The database changes `updated_at`, which is the date that the person sees
        const sealed = await sealReport({ ...content, savedAt: content.savedAt ?? row.updated_at }, account, ACCOUNT_KEY);
        if (!await openText(sealed.form_data as string, { account, browser: null })) throw new Error('A report did not survive encryption');
        await read(supabase.from('zakat_calculations').update(sealed).eq('id', row.id).eq('user_id', userId).eq('updated_at', row.updated_at).select('id'));
    }
    for (const { id, encrypted_symmetric_key: locked } of shares) {
        if (!locked || (account && await openText(locked, { account, browser: null }))) continue;
        const key = await openText(locked, keys);
        if (!key) continue;
        account ??= await getAccountKey(userId, { isChoice: false });
        await read(supabase.from('zakat_calculation_shares').update({ encrypted_symmetric_key: await encryptData(key, account) })
            .eq('id', id).eq('encrypted_symmetric_key', locked).select('id'));
    }
}
