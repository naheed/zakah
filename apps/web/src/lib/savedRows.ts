/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
/** Reads encrypted rows, and encrypts the rows that were saved before encryption. */
import { supabase } from '@/integrations/supabase/runtimeClient';
import type { Database } from '@/integrations/supabase/types';
import { LockedError, getAccountKey, getAccountKeyVersion, loadAccountKey } from '@/lib/accountKey';
import { moveReports } from '@/lib/savedReports';
import { isSealed, openRow, type SavedTable } from '../../supabase/functions/_shared/savedData';
import { encryptOldRows, rowsOf, type SavedDatabase } from '../../supabase/functions/_shared/encryptOldRows';

/** Throws when a row can't be opened, because leaving one out would make a total wrong. */
export async function openRows<T extends object>(table: SavedTable, rows: T[] | null, userId: string): Promise<T[]> {
    if (!rows?.some(isSealed)) return rows ?? [];
    const account = await loadAccountKey(userId);
    if (account.state === 'locked') throw new LockedError();
    if (account.state === 'none') throw new Error('The key to your saved data is missing.');
    return Promise.all(rows.map(row => openRow(table, row, account.key)));
}

/** The server returns at most this many rows at a time, without saying that there are more. */
const PAGE = 1000;

/** The values are part of the address, which has a maximum length. */
const VALUES = 100;

/** Every row whose column has one of these values, opened. */
export async function readRows<T extends SavedTable>(table: T, column: string, values: string[], userId: string) {
    const groups = Array.from({ length: Math.ceil(values.length / VALUES) }, (_, i) => values.slice(i * VALUES, (i + 1) * VALUES));
    const rows = await Promise.all(groups.map(group => readGroup(table, column, group)));
    return openRows(table, rows.flat(), userId);
}

async function readGroup<T extends SavedTable>(table: T, column: string, values: string[]) {
    type Row = Database['public']['Tables'][T]['Row'] & { id: string };
    const page = async (after?: string) => {
        let query = (supabase as unknown as SavedDatabase).from(table).select('*').in(column, values);
        if (after !== undefined) query = query.gt('id', after);
        const { data, error } = await (after === undefined ? query : query.order('id').limit(PAGE));
        if (error) throw new Error(error.message);
        return (data ?? []) as unknown as Row[];
    };
    let rows = await page();
    if (rows.length >= PAGE) {
        rows = [];
        for (let next = await page(FIRST_ID); next.length; next = await page(next[next.length - 1].id)) rows.push(...next);
    }
    return rows;
}
const FIRST_ID = '00000000-0000-0000-0000-000000000000';

const finished = new Set<string>();

/** Runs once after sign-in, and again after the key was unlocked, because a report can be saved before that. A row that fails stays as it was, and is tried again next time. */
export async function encryptEarlierData(userId: string): Promise<void> {
    const run = `${userId} ${getAccountKeyVersion()}`;
    if (finished.has(run)) return;
    finished.add(run);
    try {
        const db = supabase as unknown as SavedDatabase;
        const { failed } = await encryptOldRows(db, await rowsOf(db, userId), () => getAccountKey(userId));
        await moveReports(userId);
        if (failed === 0) return;
        console.error(`${failed} saved rows could not be encrypted`);
    } catch (error) {
        if (!(error instanceof LockedError)) console.error('Could not encrypt earlier data:', error);
    }
    finished.delete(run);
}
