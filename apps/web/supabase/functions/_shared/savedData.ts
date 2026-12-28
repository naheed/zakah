/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
/**
 * How saved assets, bank data and donations are encrypted. The website and the one-time
 * `encrypt-saved-data` function share this file, so it imports nothing.
 *
 * A row keeps its columns. Every column listed here holds a stand-in, and the real values are
 * together in `encrypted_payload`.
 */

type Row = Record<string, unknown>;

const NO_DATE = "1970-01-01";
const HIDDEN = "🔒";

/** The columns that must not be readable in the database, and what is stored in them instead. */
export const HIDDEN_COLUMNS = {
  asset_accounts: { institution_name: HIDDEN, name: HIDDEN, mask: null, type: "OTHER" },
  asset_snapshots: { statement_date: NO_DATE, total_value: 0 },
  asset_line_items: { description: HIDDEN, amount: 0, raw_category: null, inferred_category: null, zakat_category: "OTHER", zakat_rule_override: null },
  plaid_items: { institution_id: null, institution_name: null },
  plaid_accounts: {
    name: null, official_name: null, type: null, subtype: null, mask: null,
    balance_current: null, balance_available: null, balance_iso_currency_code: null, is_active_trader: null,
  },
  plaid_holdings: {
    name: null, ticker_symbol: null, security_type: null, quantity: null, cost_basis: null, institution_price: null,
    institution_value: null, iso_currency_code: null, unofficial_currency_code: null, price_as_of: null,
  },
  donations: { amount: 0, recipient_name: HIDDEN, recipient_category: HIDDEN, donation_date: NO_DATE, notes: null, receipt_url: null },
  zakat_years: { calculated_amount: 0, hawl_start: NO_DATE, hawl_end: NO_DATE },
  hawl_settings: { hawl_start_date: NO_DATE },
} as const satisfies Record<string, Record<string, string | number | null>>;

/** Values that have no column. They are only in `encrypted_payload`, so an earlier row doesn't have them. */
const PAYLOAD_ONLY = {
  donations: ["currency"],
  zakat_years: ["currency"],
  asset_snapshots: ["currency"],
} as const;
type PayloadOnly<Table> = Table extends keyof typeof PAYLOAD_ONLY ? (typeof PAYLOAD_ONLY)[Table][number] : never;

export type SavedTable = keyof typeof HIDDEN_COLUMNS;
export const SAVED_TABLES = Object.keys(HIDDEN_COLUMNS) as SavedTable[];

/** Names the format, so that a later one can be told apart. */
const PREFIX = "v1:";
const IV_LENGTH = 12;

/** Ties the text to its table, so that a payload cannot be passed off as another kind of row. */
const context = (table: SavedTable, iv: Uint8Array<ArrayBuffer>) => ({
  name: "AES-GCM", iv, additionalData: new TextEncoder().encode(table),
});

const toBase64 = (bytes: Uint8Array) => {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text);
};
const fromBase64 = (text: string) => Uint8Array.from(atob(text), character => character.charCodeAt(0));

/** Moves the values of the hidden columns into `encrypted_payload`. Only the columns in `row` are kept. */
export async function sealRow<Table extends SavedTable, T extends object>(
  table: Table, row: T, key: CryptoKey,
): Promise<Omit<T, PayloadOnly<Table>> & { encrypted_payload: string }> {
  const values: Row = {};
  const payloadOnly: readonly string[] = (PAYLOAD_ONLY as Partial<Record<SavedTable, readonly string[]>>)[table] ?? [];
  for (const column of [...Object.keys(HIDDEN_COLUMNS[table]), ...payloadOnly]) {
    const value = (row as Row)[column];
    if (value !== undefined) values[column] = value;
  }
  const columns = { ...row };
  for (const name of payloadOnly) delete (columns as Row)[name];
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const text = new TextEncoder().encode(JSON.stringify(values));
  const encrypted = new Uint8Array(await crypto.subtle.encrypt(context(table, iv), key, text));
  const packed = new Uint8Array(IV_LENGTH + encrypted.length);
  packed.set(iv);
  packed.set(encrypted, IV_LENGTH);
  return { ...columns, ...HIDDEN_COLUMNS[table], encrypted_payload: PREFIX + toBase64(packed) };
}

export const isSealed = (row: object): boolean => String((row as Row).encrypted_payload ?? "").startsWith(PREFIX);

/** Puts the real values back. A row from before encryption is returned as it is. Throws if the key is wrong. */
export async function openRow<T extends object>(table: SavedTable, row: T, key: CryptoKey): Promise<T> {
  if (!isSealed(row)) return row;
  const packed = fromBase64(String((row as Row).encrypted_payload).slice(PREFIX.length));
  const text = await crypto.subtle.decrypt(context(table, packed.slice(0, IV_LENGTH)), key, packed.slice(IV_LENGTH));
  return { ...row, ...JSON.parse(new TextDecoder().decode(text)) };
}

/** Encrypts a stored row, and opens the result again before anything readable is replaced. */
export async function sealStoredRow(table: SavedTable, row: Row, key: CryptoKey): Promise<Row> {
  const sealed: Row = await sealRow(table, row, key);
  const opened = await openRow(table, sealed, key);
  for (const column of Object.keys(HIDDEN_COLUMNS[table])) {
    if (JSON.stringify(opened[column]) !== JSON.stringify(row[column])) throw new Error(`${table}.${column} did not survive encryption`);
  }
  const change: Row = { encrypted_payload: sealed.encrypted_payload };
  for (const column of Object.keys(HIDDEN_COLUMNS[table])) change[column] = sealed[column];
  return change;
}

export const importKey = (base64: string): Promise<CryptoKey> =>
  crypto.subtle.importKey("raw", fromBase64(base64), { name: "AES-GCM" }, true, ["encrypt", "decrypt"]);
export const exportKey = async (key: CryptoKey): Promise<string> => toBase64(new Uint8Array(await crypto.subtle.exportKey("raw", key)));
