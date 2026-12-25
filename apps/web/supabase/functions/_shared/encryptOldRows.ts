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

interface Only { column: string; values: string[] }

/** Calls `visit` for each page of rows that still hold readable values. */
export async function eachReadablePage(db: SavedDatabase, { table, column, values }: Place, visit: (rows: Row[]) => Promise<void>) {
  for (let last: unknown; ;) {
    let query = db.from(table).select("*").in(column, values).or(NOT_ENCRYPTED);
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

/** Ids go in the address of the request, which has a maximum length. */
const IDS_PER_REQUEST = 100;

/** Every value of a column, in pages, because one answer has at most 1,000 rows. */
export async function readColumn(db: SavedDatabase, table: string, name: string, only?: Only): Promise<string[]> {
  const found: string[] = [];
  for (let last: unknown; ;) {
    let query = db.from(table).select(`id, ${name}`);
    if (only) query = query.in(only.column, only.values);
    if (last !== undefined) query = query.gt("id", last);
    const rows = await read(query.order("id").limit(PAGE));
    found.push(...rows.map(row => row[name] as string));
    if (rows.length < PAGE) return found;
    last = rows[rows.length - 1].id;
  }
}

/** Some of a person's rows: those in `table` whose `column` has one of these values. */
export interface Place extends Only { table: SavedTable }

/**
 * Where one person's rows are. Always look here, never in a whole table. In the browser, another tab can
 * sign in as someone else at any moment, and their rows must not be encrypted with this person's key.
 */
export async function rowsOf(db: SavedDatabase, userId: string): Promise<Place[]> {
  const chunks = (ids: string[]) =>
    Array.from({ length: Math.ceil(ids.length / IDS_PER_REQUEST) }, (_, i) => ids.slice(i * IDS_PER_REQUEST, (i + 1) * IDS_PER_REQUEST));
  const children = async (table: string, column: string, ids: string[]) => {
    const found: string[] = [];
    for (const values of chunks(ids)) found.push(...await readColumn(db, table, "id", { column, values }));
    return found;
  };
  const portfolios = await children("portfolios", "user_id", [userId]);
  const accounts = await children("asset_accounts", "portfolio_id", portfolios);
  const snapshots = await children("asset_snapshots", "account_id", accounts);
  const items = await children("plaid_items", "user_id", [userId]);
  const plaidAccounts = await children("plaid_accounts", "plaid_item_id", items);

  const places: Record<SavedTable, [column: string, ids: string[]]> = {
    donations: ["user_id", [userId]], zakat_years: ["user_id", [userId]], hawl_settings: ["user_id", [userId]], plaid_items: ["user_id", [userId]],
    asset_accounts: ["portfolio_id", portfolios],
    asset_snapshots: ["account_id", accounts],
    asset_line_items: ["snapshot_id", snapshots],
    plaid_accounts: ["plaid_item_id", items],
    plaid_holdings: ["plaid_account_id", plaidAccounts],
  };
  return (Object.keys(places) as SavedTable[]).flatMap(table =>
    chunks(places[table][1]).map(values => ({ table, column: places[table][0], values })));
}

/** `getKey` is called only when there is something to encrypt. */
export async function encryptOldRows(db: SavedDatabase, places: Place[], getKey: () => Promise<CryptoKey>) {
  let key: CryptoKey | undefined;
  let encrypted = 0;
  let failed = 0;
  for (const place of places) {
    await eachReadablePage(db, place, async rows => {
      if (rows.length === 0) return;
      key ??= await getKey();
      for (const row of rows) {
        try {
          await encryptRow(db, place.table, row, key);
          encrypted++;
        } catch (error) {
          failed++;
          console.error(`Could not encrypt a row of ${place.table}:`, error instanceof Error ? error.message : "unknown error");
        }
      }
    });
  }
  return { encrypted, failed };
}
