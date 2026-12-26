// @vitest-environment node
/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { loadFunction, reply, type EdgeFunction } from "./harness";

const ME = "user-me";
const OTHER = "user-other";
const headers = { Authorization: "Bearer my-token" };

/** Every table that holds a person's id, and the column it is in. */
const DELETED = [
  ["plaid_items", "user_id"], ["classification_feedback", "user_id"], ["portfolios", "user_id"],
  ["donations", "user_id"], ["zakat_years", "user_id"], ["hawl_settings", "user_id"],
  ["zakat_calculation_shares", "owner_id"], ["zakat_calculation_shares", "shared_with_user_id"],
  ["zakat_calculations", "user_id"], ["user_profiles", "id"], ["profiles", "user_id"],
] as const;
const UNLINKED = [
  ["referral_aggregates", "referrer_user_id"], ["referrals", "referrer_user_id"], ["referrals", "referred_user_id"],
] as const;

let fn: EdgeFunction;
beforeEach(async () => {
  fn = await loadFunction("delete-account");
  fn.db.users["my-token"] = { id: ME };
  for (const [table, column] of [...DELETED, ...UNLINKED]) {
    fn.db.rows(table).push({ [column]: ME, referral_code: "mine" }, { [column]: OTHER, referral_code: "theirs" });
  }
});

const rowsOf = (person: string) => Object.entries(fn.db.tables)
  .flatMap(([table, rows]) => rows.filter(row => Object.values(row).includes(person)).map(() => table));

describe("deleting an account", () => {
  it("leaves nothing that points to the person, and nobody else's data is touched", async () => {
    const others = rowsOf(OTHER);
    const response = await fn.send({}, { headers });
    expect(response.status).toBe(200);
    expect(rowsOf(ME)).toEqual([]);
    expect(rowsOf(OTHER)).toEqual(others);
    expect(fn.db.deletedUsers).toEqual([ME]);
  });

  it("deletes a report that was shared with the person after they signed up, which has only their email address", async () => {
    fn.db.users["my-token"] = { id: ME, email: "Me@example.com" };
    fn.db.tables.zakat_calculation_shares = [
      { owner_id: OTHER, shared_with_user_id: null, shared_with_email: "me@example.com" },
      { owner_id: OTHER, shared_with_user_id: null, shared_with_email: "someone@example.com" },
    ];
    expect((await fn.send({}, { headers })).status).toBe(200);
    expect(fn.db.rows("zakat_calculation_shares").map(row => row.shared_with_email)).toEqual(["someone@example.com"]);
  });

  it("keeps every anonymized usage record and total", async () => {
    const kept = {
      zakat_anonymous_events: [{ session_hash: "a".repeat(64), event_date: "2026-03-15", total_assets: 123_000, zakat_due: 3_100, source: "web" }],
      zakat_usage_aggregates: [{ period_type: "all_time", period_value: "all", calculation_count: 224, total_assets: 9_000_000, total_zakat: 200_000 }],
    };
    Object.assign(fn.db.tables, structuredClone(kept));
    expect((await fn.send({}, { headers })).status).toBe(200);
    expect(fn.db.tables).toMatchObject(kept);
  });

  it("keeps the referral counts, but nothing that leads from them to the person", async () => {
    const mySession = "b".repeat(64), otherSession = "d".repeat(64), friendSession = "c".repeat(64);
    const counts = { total_referrals: 6, total_zakat_calculated: 7_700 };
    const others = { referral_code: "other001", referrer_user_id: OTHER, referrer_session_hash: otherSession, ...counts };
    fn.db.tables.referral_aggregates = [{ referral_code: "myinvite", referrer_user_id: ME, referrer_session_hash: mySession, ...counts }, others];
    const mine = { referral_code: "myinvite", referrer_session_hash: mySession, referred_session_hash: friendSession, zakat_due: 1_300 };
    const invitedMe = { referral_code: "other001", referrer_user_id: OTHER, referrer_session_hash: otherSession, zakat_due: 900 };
    fn.db.tables.referrals = [
      { ...mine, referrer_user_id: ME },
      { ...mine, referrer_user_id: null }, // Made before the person signed in
      { ...invitedMe, referred_user_id: ME, referred_session_hash: mySession },
    ];
    await fn.send({}, { headers });

    const [kept, untouched] = fn.db.rows("referral_aggregates");
    expect(kept).toMatchObject({ referrer_user_id: null, ...counts });
    expect(untouched).toEqual(others);
    // The code and the session change everywhere at once, so direct and indirect counts still add up
    const anonymous = { ...mine, referrer_user_id: null, referral_code: kept.referral_code, referrer_session_hash: kept.referrer_session_hash };
    expect(fn.db.rows("referrals")).toEqual([
      anonymous, anonymous, { ...invitedMe, referred_user_id: null, referred_session_hash: kept.referrer_session_hash },
    ]);
    expect(JSON.stringify(fn.db.tables)).not.toMatch(new RegExp(`myinvite|user-me|${mySession}`));
  });

  it("gives a new account in the same browser tab its own invite, without the old counts", async () => {
    const session = "b".repeat(64);
    const old = { referral_code: "myinvite", referrer_user_id: ME, referrer_session_hash: session, total_referrals: 6 };
    fn.db.tables.referral_aggregates = [old];
    await fn.send({}, { headers });

    const invite = await loadFunction("generate-referral-code");
    invite.db.tables.referral_aggregates = fn.db.rows("referral_aggregates");
    invite.db.users["new-token"] = { id: "user-new" };
    const { code } = await (await invite.send({ sessionHash: session }, { headers: { authorization: "Bearer new-token" } })).json();
    expect(code).toMatch(/^[a-z0-9]{8}$/);
    expect(invite.db.rows("referral_aggregates")).toEqual([
      expect.objectContaining({ referrer_user_id: null, total_referrals: 6 }),
      expect.objectContaining({ referral_code: code, referrer_user_id: "user-new", total_referrals: 0 }),
    ]);
  });

  it("knows every table in the database types that holds a person's id", () => {
    const types = fs.readFileSync(path.resolve(__dirname, "../../src/integrations/supabase/types.ts"), "utf8");
    const tables = types.slice(types.indexOf("    Tables: {"), types.indexOf("    Views: {"));
    const found = [...tables.matchAll(/^ {6}(\w+): \{\n {8}Row: \{\n([\s\S]*?)\n {8}\}/gm)].flatMap(([, table, columns]) =>
      [...columns.matchAll(/^ +(\w*user_id|owner_id):/gm)].map(([, column]) => `${table}.${column}`));
    expect(found.length).toBeGreaterThan(10);
    const handled = [...DELETED, ...UNLINKED].map(([table, column]) => `${table}.${column}`);
    // user_profiles uses the person's id as its own id
    expect(found.sort()).toEqual(handled.filter(name => name !== "user_profiles.id").sort());
  });

  it.each([...new Set(DELETED.map(([table]) => table))])("keeps the login and reports failure when %s cannot be deleted", async (table) => {
    fn.db.failing.add(`delete ${table}`);
    const response = await fn.send({}, { headers });
    expect(response.status).toBe(500);
    expect(fn.db.deletedUsers).toEqual([]);
  });

  it("reports failure when the login cannot be deleted", async () => {
    fn.db.failing.add("deleteUser");
    expect((await fn.send({}, { headers })).status).toBe(500);
  });

  it.each([["no token", {}], ["an unknown token", { Authorization: "Bearer stolen" }]])("refuses %s and deletes nothing", async (_name, sent) => {
    const before = structuredClone(fn.db.tables);
    expect((await fn.send({}, { headers: sent as Record<string, string> })).status).toBe(401);
    expect(fn.db.tables).toEqual(before);
    expect(fn.db.deletedUsers).toEqual([]);
  });
});

describe("bank connections", () => {
  const plaid = { PLAID_CLIENT_ID: "client", PLAID_SECRET: "plaid-secret", PLAID_ENCRYPTION_KEY: "master-key" };

  /** A row as plaid-exchange-token stores it. */
  async function storedConnection() {
    const exchange = await loadFunction("plaid-exchange-token");
    Object.assign(exchange.env, plaid);
    exchange.db.users["my-token"] = { id: ME };
    exchange.fetch.mockImplementation(async url => reply(
      String(url).endsWith("/exchange") ? { access_token: "access-secret-1", item_id: "item-1" } : { accounts: [], holdings: [], securities: [] }));
    await exchange.send({ public_token: "public" }, { headers });
    return exchange.db.rows("plaid_items")[0];
  }

  async function withConnection() {
    const row = await storedConnection();
    fn = await loadFunction("delete-account");
    Object.assign(fn.env, plaid);
    fn.db.users["my-token"] = { id: ME };
    fn.db.tables.plaid_items = [row];
  }

  it("revokes the bank connection with the real token before deleting it", async () => {
    await withConnection();
    fn.fetch.mockResolvedValue(reply({}));
    expect((await fn.send({}, { headers })).status).toBe(200);
    expect(fn.fetch).toHaveBeenCalledTimes(1);
    const [url, init] = fn.fetch.mock.calls[0];
    expect(url).toBe("https://sandbox.plaid.com/item/remove");
    expect(JSON.parse(init!.body as string)).toEqual({ client_id: "client", secret: "plaid-secret", access_token: "access-secret-1" });
    expect(fn.db.rows("plaid_items")).toEqual([]);
    expect(fn.logs()).not.toContain("access-secret-1");
  });

  it("still deletes the account when the bank service is down", async () => {
    await withConnection();
    fn.fetch.mockRejectedValue(new Error("down"));
    expect((await fn.send({}, { headers })).status).toBe(200);
    expect(fn.db.deletedUsers).toEqual([ME]);
    expect(fn.db.rows("plaid_items")).toEqual([]);
  });
});
