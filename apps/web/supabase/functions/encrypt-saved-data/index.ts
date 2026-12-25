/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
/**
 * Encrypts the readable rows of people who have not signed in since encryption was added.
 * Run it by hand, with the ENCRYPT_SAVED_DATA_SECRET. It only counts, unless the body is {"apply": true}.
 *
 * It answers with counts, never with values or user ids. A person with a recovery phrase is skipped,
 * because the server cannot open their key. Their browser encrypts the rows when they sign in.
 */
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { eachReadablePage, encryptOldRows, type SavedDatabase } from "../_shared/encryptOldRows.ts";
import { exportKey, importKey, type SavedTable } from "../_shared/savedData.ts";

/** Edge functions are stopped after a few minutes. The answer says when another run is needed. */
const TIME_LIMIT_MS = 60_000;
/** Ids go in the address of the request, which has a maximum length. */
const IDS_PER_REQUEST = 100;

const answer = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

serve(async (req) => {
  const secret = Deno.env.get("ENCRYPT_SAVED_DATA_SECRET");
  if (!secret || req.headers.get("x-encrypt-secret") !== secret) return answer({ error: "Unauthorized" }, 401);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const saved = db as unknown as SavedDatabase;
  const started = Date.now();

  /** Every value of a column, in pages, because one answer has at most 1,000 rows. */
  async function column(table: string, name: string, only?: { column: string; values: string[] }): Promise<string[]> {
    const found: string[] = [];
    for (let last = ""; ;) {
      let query = db.from(table).select(`id, ${name}`).order("id").limit(1000);
      if (only) query = query.in(only.column, only.values);
      if (last) query = query.gt("id", last);
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      const rows = (data ?? []) as unknown as Record<string, string>[];
      found.push(...rows.map(row => row[name]));
      if (rows.length < 1000) return found;
      last = rows[rows.length - 1].id;
    }
  }

  const chunks = (ids: string[]) =>
    Array.from({ length: Math.ceil(ids.length / IDS_PER_REQUEST) }, (_, i) => ids.slice(i * IDS_PER_REQUEST, (i + 1) * IDS_PER_REQUEST));

  async function children(table: string, parent: string, ids: string[]): Promise<string[]> {
    const found: string[] = [];
    for (const values of chunks(ids)) found.push(...await column(table, "id", { column: parent, values }));
    return found;
  }

  /** Where one person's rows are. */
  async function rowsOf(userId: string): Promise<{ table: SavedTable; column: string; ids: string[] }[]> {
    const own = { column: "user_id", ids: [userId] };
    const portfolios = await children("portfolios", "user_id", [userId]);
    const accounts = await children("asset_accounts", "portfolio_id", portfolios);
    const snapshots = await children("asset_snapshots", "account_id", accounts);
    const items = await children("plaid_items", "user_id", [userId]);
    const plaidAccounts = await children("plaid_accounts", "plaid_item_id", items);
    return [
      { table: "donations", ...own }, { table: "zakat_years", ...own }, { table: "hawl_settings", ...own }, { table: "plaid_items", ...own },
      { table: "asset_accounts", column: "portfolio_id", ids: portfolios },
      { table: "asset_snapshots", column: "account_id", ids: accounts },
      { table: "asset_line_items", column: "snapshot_id", ids: snapshots },
      { table: "plaid_accounts", column: "plaid_item_id", ids: items },
      { table: "plaid_holdings", column: "plaid_account_id", ids: plaidAccounts },
    ];
  }

  async function readKeys(userId: string) {
    const { data, error } = await db.from("user_profiles")
      .select("managed_key, encrypted_master_key, persistence_mode").eq("id", userId).maybeSingle();
    if (error) throw new Error(error.message);
    return data as { managed_key: string | null; encrypted_master_key: string | null; persistence_mode: string | null } | null;
  }

  /** The same rules as the website's accountKey.ts: never replace a key, and use the one that the database kept. */
  async function managedKey(userId: string): Promise<CryptoKey> {
    const created = {
      managed_key: await exportKey(await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"])),
      persistence_mode: "managed",
    };
    const added = await db.from("user_profiles").upsert({ id: userId, ...created }, { onConflict: "id", ignoreDuplicates: true });
    if (added.error) throw new Error(added.error.message);
    const filled = await db.from("user_profiles").update(created).eq("id", userId).is("managed_key", null).is("encrypted_master_key", null);
    if (filled.error) throw new Error(filled.error.message);
    const kept = (await readKeys(userId))?.managed_key;
    if (!kept) throw new Error("the key was not saved");
    return importKey(kept);
  }

  try {
    const { apply = false } = await req.json().catch(() => ({}));
    const owners = await Promise.all(["portfolios", "donations", "zakat_years", "hawl_settings", "plaid_items"].map(table => column(table, "user_id")));
    const people = [...new Set(owners.flat())];

    const result = { applied: apply === true, finished: true, people: 0, readable: {} as Record<string, number>, encrypted: 0, failed: 0, waitingForPhrase: 0 };
    for (const userId of people) {
      if (Date.now() - started > TIME_LIMIT_MS) {
        result.finished = false;
        break;
      }
      const places = await rowsOf(userId);
      let readable = 0;
      for (const { table, column, ids } of places) {
        for (const values of chunks(ids)) {
          await eachReadablePage(saved, table, async rows => {
            readable += rows.length;
            result.readable[table] = (result.readable[table] ?? 0) + rows.length;
          }, { column, values });
        }
      }
      if (readable === 0) continue;
      result.people++;

      const keys = await readKeys(userId);
      if (keys?.encrypted_master_key && !(keys.managed_key && keys.persistence_mode === "managed")) {
        result.waitingForPhrase++;
        continue;
      }
      if (apply !== true) continue;

      const key = await managedKey(userId);
      for (const { table, column, ids } of places) {
        for (const values of chunks(ids)) {
          const done = await encryptOldRows(saved, [table], () => Promise.resolve(key), { column, values });
          result.encrypted += done.encrypted;
          result.failed += done.failed;
        }
      }
    }
    return answer(result);
  } catch (error) {
    console.error("[encrypt-saved-data]", error instanceof Error ? error.message : "unknown error");
    return answer({ error: "Stopped by an error. Nothing readable was lost. It is safe to run again." }, 500);
  }
});
