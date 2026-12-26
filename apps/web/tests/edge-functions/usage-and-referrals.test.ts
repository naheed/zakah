// @vitest-environment node
/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadFunction, type EdgeFunction } from "./harness";

const HASH = "a".repeat(64);
let fn: EdgeFunction;

describe("get-usage-metrics", () => {
  const row = (period_type: string, period_value: string, n: number) =>
    ({ period_type, period_value, calculation_count: n, unique_sessions: n + 1, total_assets: n * 1000, total_zakat: n * 100 });
  const shown = (n: number) => ({ calculations: n, uniqueSessions: n + 1, totalAssets: n * 1000, totalZakat: n * 100 });
  const none = { calculations: 0, uniqueSessions: 0, totalAssets: 0, totalZakat: 0 };

  beforeEach(async () => {
    vi.useFakeTimers({ now: new Date("2026-03-15T12:00:00Z"), toFake: ["Date"] });
    fn = await loadFunction("get-usage-metrics");
  });

  it("returns the totals of all time, this month and this year", async () => {
    fn.db.tables.zakat_usage_aggregates = [
      row("all_time", "all", 50), row("yearly", "2025", 30), row("yearly", "2026", 20), row("monthly", "2026-02", 7), row("monthly", "2026-03", 3),
    ];
    const response = await fn.send(undefined, { method: "GET" });
    expect(await response.json()).toEqual({ allTime: shown(50), currentYear: shown(20), currentMonth: shown(3), lastUpdated: "2026-03-15T12:00:00.000Z" });
  });

  it("returns zeros before the first estimate", async () => {
    expect(await (await fn.send()).json()).toMatchObject({ allTime: none, currentYear: none, currentMonth: none });
  });

  it("answers 500 instead of zeros when the database fails", async () => {
    fn.db.failing.add("select zakat_usage_aggregates");
    expect((await fn.send()).status).toBe(500);
  });
});

const signedIn = (token: string) => ({ headers: { authorization: `Bearer ${token}` } });

describe("get-referral-stats", () => {
  let askedFor: unknown[];
  const totalsOf = (people: number) => {
    fn.db.rpcs.get_invite_totals = ({ p_codes }) => {
      askedFor.push(p_codes);
      return [{ people, people_in_totals: Math.floor(people / 5) * 5, total_zakat: 7_700, total_assets: 308_000 }];
    };
  };
  beforeEach(async () => {
    fn = await loadFunction("get-referral-stats");
    fn.db.users["my-token"] = { id: "user-1" };
    fn.db.tables.referral_aggregates = [
      { referral_code: "visitor1", referrer_session_hash: HASH, referrer_user_id: null, created_at: "2026-01-01" },
      { referral_code: "account2", referrer_session_hash: "account-2", referrer_user_id: "user-1", created_at: "2026-01-03" },
      { referral_code: "account1", referrer_session_hash: HASH, referrer_user_id: "user-1", created_at: "2026-01-02" },
    ];
    askedFor = [];
    totalsOf(0);
  });

  it.each([1, 4])("hides the amounts at %i people, from the answer and from the logs", async (people) => {
    totalsOf(people);
    expect(await (await fn.send({ sessionHash: HASH })).json()).toEqual({
      referralCode: "visitor1", totalReferrals: people, peopleInTotals: 0, totalZakatCalculated: null, totalAssetsCalculated: null, thresholdMet: false,
    });
    expect(fn.logs()).not.toMatch(/7700|308000/);
  });

  it("shows the totals from 5 people, and how many people they cover", async () => {
    totalsOf(7);
    expect(await (await fn.send({ sessionHash: HASH })).json()).toEqual({
      referralCode: "visitor1", totalReferrals: 7, peopleInTotals: 5, totalZakatCalculated: 7_700, totalAssetsCalculated: 308_000, thresholdMet: true,
    });
  });

  it("counts every invite of the account, on any device", async () => {
    await fn.send({ sessionHash: "b".repeat(64) }, signedIn("my-token"));
    expect(askedFor).toEqual([["account1", "account2"]]);
  });

  it("does not count an account's invite for a visitor in the same browser", async () => {
    await fn.send({ sessionHash: HASH });
    expect(askedFor).toEqual([["visitor1"]]);
  });

  it("gives nothing to someone who only knows the code", async () => {
    await fn.send({ sessionHash: "b".repeat(64), referralCode: "visitor1" });
    expect(askedFor).toEqual([[]]);
  });

  it.each([[{}], [{ referralCode: "visitor1" }], [{ sessionHash: "short" }]])("refuses %j", async (body) => {
    expect((await fn.send(body)).status).toBe(400);
  });

  it.each(["rpc get_invite_totals", "select referral_aggregates"])("answers 500 when %s fails", async (call) => {
    fn.db.failing.add(call);
    expect((await fn.send({ sessionHash: HASH })).status).toBe(500);
  });
});

describe("generate-referral-code", () => {
  beforeEach(async () => {
    fn = await loadFunction("generate-referral-code");
    fn.db.users = { "token-1": { id: "user-1" }, "token-2": { id: "user-2" } };
  });
  const codeFor = async (sessionHash: string, token = "anon-key") => (await (await fn.send({ sessionHash }, signedIn(token))).json()).code;

  it("makes a short code and returns the same one next time", async () => {
    const code = await codeFor(HASH);
    expect(code).toMatch(/^[a-z0-9]{8}$/);
    expect(await codeFor(HASH)).toBe(code);
    expect(fn.db.rows("referral_aggregates")).toHaveLength(1);
    expect(await codeFor("b".repeat(64))).not.toBe(code);
  });

  it("keeps the code when the person signs in, on every device", async () => {
    const code = await codeFor(HASH);
    expect(await codeFor(HASH, "token-1")).toBe(code);
    expect(await codeFor("b".repeat(64), "token-1")).toBe(code);
  });

  it("does not hand one person's code to another who uses the same browser", async () => {
    const code = await codeFor(HASH, "token-1");
    expect(await codeFor(HASH, "token-2")).not.toBe(code);
    expect(await codeFor(HASH)).not.toBe(code);
  });

  it("ignores an account named in the request itself", async () => {
    const code = await codeFor(HASH, "token-1");
    const response = await fn.send({ sessionHash: "b".repeat(64), userId: "user-1" });
    expect((await response.json()).code).not.toBe(code);
  });

  it("never stores the browser's code next to an account", async () => {
    const code = await codeFor(HASH);
    fn.db.tables.referrals = [{ referral_code: code, referrer_session_hash: HASH }];
    await codeFor(HASH, "token-1");
    await codeFor("b".repeat(64), "token-2");
    expect(JSON.stringify(fn.db.tables)).not.toMatch(/a{64}|b{64}/);
    expect(fn.db.rows("referrals")[0].referrer_session_hash).toBe(fn.db.rows("referral_aggregates")[0].referrer_session_hash);
  });

  it.each([undefined, "short", 5])("refuses the session code %s", async (sessionHash) => {
    expect((await fn.send({ sessionHash })).status).toBe(400);
    expect(fn.db.rows("referral_aggregates")).toEqual([]);
  });

  it.each(["select", "insert"])("answers 500 when the %s fails", async (action) => {
    fn.db.failing.add(`${action} referral_aggregates`);
    expect((await fn.send({ sessionHash: HASH })).status).toBe(500);
  });
});
