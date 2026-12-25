/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
/** Reads encrypted rows, and encrypts the rows that were saved before encryption. */
import { supabase } from '@/integrations/supabase/runtimeClient';
import { LockedError, getAccountKey, loadAccountKey } from '@/lib/accountKey';
import { SAVED_TABLES, isSealed, openRow, type SavedTable } from '../../supabase/functions/_shared/savedData';
import { encryptOldRows, type SavedDatabase } from '../../supabase/functions/_shared/encryptOldRows';

/** Throws when a row can't be opened, because leaving one out would make a total wrong. */
export async function openRows<T extends object>(table: SavedTable, rows: T[] | null, userId: string): Promise<T[]> {
    if (!rows?.some(isSealed)) return rows ?? [];
    const account = await loadAccountKey(userId);
    if (account.state === 'locked') throw new LockedError();
    if (account.state === 'none') throw new Error('The key to your saved data is missing.');
    return Promise.all(rows.map(row => openRow(table, row, account.key)));
}

const finished = new Set<string>();

/** Runs once after sign-in. A row that fails stays as it was, and is tried again next time. */
export async function encryptEarlierData(userId: string): Promise<void> {
    if (finished.has(userId)) return;
    finished.add(userId);
    try {
        // Row level security limits this to the person's own rows
        const { failed } = await encryptOldRows(supabase as unknown as SavedDatabase, SAVED_TABLES, () => getAccountKey(userId));
        if (failed === 0) return;
        console.error(`${failed} saved rows could not be encrypted`);
    } catch (error) {
        if (!(error instanceof LockedError)) console.error('Could not encrypt earlier data:', error);
    }
    finished.delete(userId);
}
