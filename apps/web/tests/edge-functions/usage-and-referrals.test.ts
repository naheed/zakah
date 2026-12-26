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

describe("get-referral-stats", () => {
  const stats = (total_referrals: number) => () => [{ total_referrals, total_zakat_calculated: 7_700, total_assets_calculated: 308_000 }];
  beforeEach(async () => { fn = await loadFunction("get-referral-stats"); });

  it.each([1, 4])("hides the amounts at %i referrals, from the answer and from the logs", async (count) => {
    fn.db.rpcs.get_recursive_referral_stats = stats(count);
    const response = await fn.send({ referralCode: "friend01" });
    expect(await response.json()).toEqual({
      referralCode: "friend01", totalReferrals: count, totalZakatCalculated: null, totalAssetsCalculated: null, thresholdMet: false,
    });
    expect(fn.logs()).not.toMatch(/7700|308000/);
  });

  it("shows the totals from 5 referrals", async () => {
    fn.db.rpcs.get_recursive_referral_stats = stats(5);
    expect(await (await fn.send({ referralCode: "friend01" })).json()).toEqual({
      referralCode: "friend01", totalReferrals: 5, totalZakatCalculated: 7_700, totalAssetsCalculated: 308_000, thresholdMet: true,
    });
  });

  it("finds the person's own code from their session", async () => {
    fn.db.rpcs.get_recursive_referral_stats = stats(1);
    fn.db.tables.referral_aggregates = [{ referral_code: "mine0001", referrer_session_hash: HASH }];
    expect(await (await fn.send({ sessionHash: HASH })).json()).toMatchObject({ referralCode: "mine0001" });
  });

  it("answers with zeros for a person who has no code yet", async () => {
    // Like the live database, which has no version of this function without p_referral_code
    fn.db.rpcs.get_recursive_referral_stats = (args) => {
      if (!("p_referral_code" in JSON.parse(JSON.stringify(args)))) throw new Error("function not found");
      return [{ total_referrals: 0, total_zakat_calculated: 0, total_assets_calculated: 0 }];
    };
    const response = await fn.send({ sessionHash: HASH });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ totalReferrals: 0, thresholdMet: false });
  });

  it.each([[{}], [{ referralCode: "x".repeat(21) }], [{ sessionHash: "short" }]])("refuses %j", async (body) => {
    expect((await fn.send(body)).status).toBe(400);
  });

  it("answers 500 when the database fails", async () => {
    expect((await fn.send({ referralCode: "friend01" })).status).toBe(500);
  });
});

describe("generate-referral-code", () => {
  beforeEach(async () => { fn = await loadFunction("generate-referral-code"); });
  const codeFor = async (body: unknown) => (await (await fn.send(body)).json()).code;

  it("makes a short code and returns the same one next time", async () => {
    const code = await codeFor({ sessionHash: HASH });
    expect(code).toMatch(/^[a-z0-9]{8}$/);
    expect(await codeFor({ sessionHash: HASH })).toBe(code);
    expect(fn.db.rows("referral_aggregates")).toHaveLength(1);
    expect(await codeFor({ sessionHash: "b".repeat(64) })).not.toBe(code);
  });

  it("keeps the code when the person signs in, on every device", async () => {
    const code = await codeFor({ sessionHash: HASH });
    expect(await codeFor({ sessionHash: HASH, userId: "user-1" })).toBe(code);
    expect(await codeFor({ sessionHash: "b".repeat(64), userId: "user-1" })).toBe(code);
  });

  it("does not hand one person's code to another who uses the same browser", async () => {
    await codeFor({ sessionHash: HASH, userId: "user-1" });
    await codeFor({ sessionHash: HASH, userId: "user-2" });
    expect(fn.db.rows("referral_aggregates")[0].referrer_user_id).toBe("user-1");
  });

  it.each([undefined, "short", 5])("refuses the session code %s", async (sessionHash) => {
    expect((await fn.send({ sessionHash })).status).toBe(400);
    expect(fn.db.rows("referral_aggregates")).toEqual([]);
  });

  it("answers 500 when the code cannot be saved", async () => {
    fn.db.failing.add("insert referral_aggregates");
    expect((await fn.send({ sessionHash: HASH })).status).toBe(500);
  });
});
