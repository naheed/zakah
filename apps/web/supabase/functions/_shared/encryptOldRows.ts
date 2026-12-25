/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
/** Encrypts rows that were saved in readable form. The website and `encrypt-saved-data` share this file. */
import { HIDDEN_COLUMNS, isSealed, sealStoredRow, type SavedTable } from "./savedData.ts";

type Row = Record<string, unknown>;
type Answer = { data: Row[] | null; error: { message: string } | null };
interface Query extends PromiseLike<Answer> {
  select(columns: string): Query;
  update(values: Row): Query;
  eq(column: string, value: unknown): Query;
  is(column: string, value: null): Query;
  in(column: string, values: unknown[]): Query;
  gt(column: string, value: unknown): Query;
  or(filter: string): Query;
  order(column: string): Query;
  limit(count: number): Query;
}
/** The part of a Supabase client that this needs. */
export interface SavedDatabase { from(table: string): Query }

/** No payload, or one in the older format that bank data had beside the readable values. */
const NOT_ENCRYPTED = 'encrypted_payload.is.null,encrypted_payload.not.like."v1:%"';
const PAGE = 500;

const read = async (query: Query): Promise<Row[]> => {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data ?? [];
};

/** Calls `visit` for each page of rows that still hold readable values. `only` narrows them down. */
export async function eachReadablePage(
  db: SavedDatabase, table: SavedTable, visit: (rows: Row[]) => Promise<void>, only?: { column: string; values: unknown[] },
) {
  for (let last: unknown; ;) {
    let query = db.from(table).select("*").or(NOT_ENCRYPTED);
    if (only) query = query.in(only.column, only.values);
    if (last !== undefined) query = query.gt("id", last);
    const rows = await read(query.order("id").limit(PAGE));
    const hidden = Object.entries(HIDDEN_COLUMNS[table]);
    await visit(rows.filter(row => !isSealed(row) && hidden.some(([column, standIn]) => (row[column] ?? null) !== standIn)));
    if (rows.length < PAGE) return;
    last = rows[rows.length - 1].id;
  }
}

/** Replaces the row only if nobody changed its payload in the meantime. */
export async function encryptRow(db: SavedDatabase, table: SavedTable, row: Row, key: CryptoKey) {
  const update = db.from(table).update(await sealStoredRow(table, row, key)).eq("id", row.id);
  const before = row.encrypted_payload ?? null;
  await read((before === null ? update.is("encrypted_payload", null) : update.eq("encrypted_payload", before)).select("id"));
}

/** `getKey` is called only when there is something to encrypt. */
export async function encryptOldRows(
  db: SavedDatabase, tables: readonly SavedTable[], getKey: () => Promise<CryptoKey>, only?: { column: string; values: unknown[] },
) {
  let key: CryptoKey | undefined;
  let encrypted = 0;
  let failed = 0;
  for (const table of tables) {
    await eachReadablePage(db, table, async rows => {
      if (rows.length === 0) return;
      key ??= await getKey();
      for (const row of rows) {
        try {
          await encryptRow(db, table, row, key);
          encrypted++;
        } catch (error) {
          failed++;
          console.error(`Could not encrypt a row of ${table}:`, error instanceof Error ? error.message : "unknown error");
        }
      }
    }, only);
  }
  return { encrypted, failed };
}
