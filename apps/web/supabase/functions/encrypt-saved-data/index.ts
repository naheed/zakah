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
import { eachReadablePage, encryptOldRows, readColumn, rowsOf, type SavedDatabase } from "../_shared/encryptOldRows.ts";
import { exportKey, importKey } from "../_shared/savedData.ts";

/** Edge functions are stopped after a few minutes. If more is left, send `next` from the answer as `after`. */
const TIME_LIMIT_MS = 60_000;

/** People are visited in the order of this value. It says where to continue, without naming anyone. */
async function placeInLine(userId: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(userId));
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
}

const answer = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

serve(async (req) => {
  const secret = Deno.env.get("ENCRYPT_SAVED_DATA_SECRET");
  if (!secret || req.headers.get("x-encrypt-secret") !== secret) return answer({ error: "Unauthorized" }, 401);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const saved = db as unknown as SavedDatabase;
  const started = Date.now();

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
    const { apply = false, after = "" } = await req.json().catch(() => ({}));
    const owners = await Promise.all(["portfolios", "donations", "zakat_years", "hawl_settings", "plaid_items"].map(table => readColumn(saved, table, "user_id")));
    const line = await Promise.all([...new Set(owners.flat())].map(async userId => ({ userId, place: await placeInLine(userId) })));
    const people = line.filter(({ place }) => place > String(after)).sort((a, b) => (a.place < b.place ? -1 : 1));

    const result = {
      applied: apply === true, finished: true, next: undefined as string | undefined,
      people: 0, readable: {} as Record<string, number>, encrypted: 0, failed: 0, waitingForPhrase: 0,
    };
    for (const [i, { userId }] of people.entries()) {
      // At least one person each time, so that every run gets further
      if (i > 0 && Date.now() - started > TIME_LIMIT_MS) {
        result.finished = false;
        result.next = people[i - 1].place;
        break;
      }
      const places = await rowsOf(saved, userId);
      let readable = 0;
      for (const place of places) {
        await eachReadablePage(saved, place, async rows => {
          readable += rows.length;
          result.readable[place.table] = (result.readable[place.table] ?? 0) + rows.length;
        });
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
      const done = await encryptOldRows(saved, places, () => Promise.resolve(key));
      result.encrypted += done.encrypted;
      result.failed += done.failed;
    }
    return answer(result);
  } catch (error) {
    console.error("[encrypt-saved-data]", error instanceof Error ? error.message : "unknown error");
    return answer({ error: "Stopped by an error. Nothing readable was lost. It is safe to run again." }, 500);
  }
});
