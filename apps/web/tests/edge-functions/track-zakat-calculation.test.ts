// @vitest-environment node
/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RELEASES } from "@zakatflow/core";
import { loadFunction, ORIGIN, type EdgeFunction } from "./harness";
import type { Row } from "./fakes/supabase";

const HASH = "a".repeat(64);
const estimate = { sessionHash: HASH, totalAssets: 123_456, zakatDue: 3_086 };

let fn: EdgeFunction;
/** What the database's increment_usage_aggregate was asked to add. */
let added: Row[];

beforeEach(async () => {
  vi.useFakeTimers({ now: new Date("2026-03-15T12:00:00Z"), toFake: ["Date"] });
  fn = await loadFunction("track-zakat-calculation");
  added = [];
  fn.db.rpcs.increment_usage_aggregate = args => { added.push(args); };
});

describe("counting an estimate", () => {
  it("stores the totals rounded to $1,000 and $100, never the exact amounts", async () => {
    const response = await fn.send(estimate);
    expect(response.status).toBe(200);
    expect(fn.db.rows("zakat_anonymous_events")).toEqual([{
      id: expect.any(String), session_hash: HASH, event_date: "2026-03-15",
      total_assets: 123_000, zakat_due: 3_100, source: "web",
    }]);
    expect(fn.logs()).not.toMatch(/123,?456|3,?086/);
  });

  it("adds the rounded totals once to the month, the year and all time", async () => {
    await fn.send(estimate);
    expect(added).toEqual([["monthly", "2026-03"], ["yearly", "2026"], ["all_time", "all"]].map(([type, value]) => ({
      p_period_type: type, p_period_value: value, p_assets: 123_000, p_zakat: 3_100,
    })));
  });

  it("counts a session once a day, and again the next day", async () => {
    await fn.send(estimate);
    await fn.send({ ...estimate, totalAssets: 500_000, zakatDue: 12_500 });
    expect(fn.db.rows("zakat_anonymous_events")).toHaveLength(1);
    expect(added).toHaveLength(3);

    vi.setSystemTime(new Date("2026-03-16T00:00:01Z"));
    await fn.send(estimate);
    expect(fn.db.rows("zakat_anonymous_events")).toHaveLength(2);
    expect(added).toHaveLength(6);
  });

  it.each([["chatgpt", "chatgpt"], ["claude", "claude"], ["mcp", "mcp"], ["web", "web"], [undefined, "web"], ["<script>", "web"], [7, "web"]])(
    "records source %s as %s", async (source, stored) => {
      await fn.send({ ...estimate, source });
      expect(fn.db.rows("zakat_anonymous_events")[0].source).toBe(stored);
    });

  it("still updates the totals when the database function is missing", async () => {
    fn.db.rpcs = {};
    const old = { unique_sessions: 4, total_assets: 1_000, total_zakat: 200, calculation_count: 9 };
    fn.db.tables.zakat_usage_aggregates = [{ period_type: "all_time", period_value: "all", ...old }];
    await fn.send(estimate);
    expect(fn.db.rows("zakat_usage_aggregates")).toEqual([
      expect.objectContaining({ period_type: "all_time", unique_sessions: 5, total_assets: 124_000, total_zakat: 3_300, calculation_count: 10 }),
      expect.objectContaining({ period_type: "monthly", unique_sessions: 1, total_assets: 123_000, total_zakat: 3_100, calculation_count: 1 }),
      expect.objectContaining({ period_type: "yearly", unique_sessions: 1, total_assets: 123_000, total_zakat: 3_100, calculation_count: 1 }),
    ]);
  });

  it("does not add to the totals when the estimate could not be stored", async () => {
    fn.db.failing.add("upsert zakat_anonymous_events");
    await fn.send(estimate);
    expect(added).toEqual([]);
  });
});

describe("counting the method, the country and the nisab", () => {
  const choices = { methodology: "hanafi", country: "gb", isAboveNisab: true };
  const month = { event_date: "2026-03-01", surface: "web" };

  it("adds each to its own total for the month, and none to the usage record", async () => {
    await fn.send({ ...estimate, ...choices });
    expect(fn.db.counted).toEqual([
      { ...month, metric_name: "estimate_method", dim_1: "hanafi" },
      { ...month, metric_name: "estimate_country", dim_1: "gb" },
      { ...month, metric_name: "estimate_nisab", dim_1: "reached" },
    ]);
    expect(JSON.stringify(fn.db.tables)).not.toMatch(/hanafi|gb|reached/);
    expect(fn.logs()).not.toMatch(/hanafi|gb|reached/);
  });

  it("counts them once a day for each session, like the estimate", async () => {
    await fn.send({ ...estimate, ...choices });
    await fn.send({ ...estimate, ...choices, methodology: "maliki" });
    expect(fn.db.counted).toHaveLength(3);
  });

  it("says which assistant it was, and that the nisab was not reached", async () => {
    await fn.send({ ...estimate, source: "claude", isAboveNisab: false });
    expect(fn.db.counted).toEqual([{ ...month, surface: "claude", metric_name: "estimate_nisab", dim_1: "not_reached" }]);
  });

  it.each(["my own method", "me@example.com", 7, null, ["hanafi"]])("stores %j as other", async (methodology) => {
    await fn.send({ ...estimate, methodology, country: "Atlantis" });
    expect(fn.db.counted.map(({ dim_1 }) => dim_1)).toEqual(["other", "other"]);
  });

  it("knows every method and country that ZakatFlow offers", async () => {
    for (const [index, methodology] of [...new Set([...RELEASES.website, ...RELEASES.chat_apps])].entries()) {
      await fn.send({ ...estimate, sessionHash: String(index).padEnd(64, "a"), methodology });
      expect(fn.db.counted.at(-1)!.dim_1).toBe(methodology);
    }
  });

  it("counts nothing for an older website, and the estimate also when the counts fail", async () => {
    await fn.send(estimate);
    expect(fn.db.counted).toEqual([]);
    fn.db.failing.add("rpc increment_counters");
    expect((await fn.send({ ...estimate, ...choices, sessionHash: "b".repeat(64) })).status).toBe(200);
    expect(added).toHaveLength(6);
  });
});

describe("refusing bad data", () => {
  it.each([
    ["no session code", { sessionHash: undefined }],
    ["a short session code", { sessionHash: "abc" }],
    ["assets sent as text", { totalAssets: "5000" }],
    ["negative assets", { totalAssets: -1, zakatDue: 0 }],
    ["assets above $100 billion", { totalAssets: 100_000_000_001 }],
    ["negative zakat", { zakatDue: -1 }],
    ["zakat above $10 billion", { totalAssets: 90_000_000_000, zakatDue: 10_000_000_001 }],
    ["more zakat than assets", { totalAssets: 100, zakatDue: 101 }],
  ])("refuses %s", async (_name, change) => {
    const response = await fn.send({ ...estimate, ...change });
    expect(response.status).toBe(400);
    expect(fn.db.rows("zakat_anonymous_events")).toEqual([]);
    expect(added).toEqual([]);
  });

  it("answers 500 without details when the request is not JSON", async () => {
    const response = await fn.send("not json");
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Internal server error" });
  });
});

describe("referrals", () => {
  let credited: Row[];
  beforeEach(() => {
    credited = [];
    fn.db.rpcs.increment_referral_aggregate = args => { credited.push(args); };
    fn.db.tables.referral_aggregates = [{ referral_code: "friend01", referrer_session_hash: "f".repeat(64), referrer_user_id: null }];
  });

  it("credits the person whose link was used, with rounded totals", async () => {
    await fn.send({ ...estimate, referredBy: "friend01" });
    expect(fn.db.rows("referrals")).toEqual([expect.objectContaining({
      referral_code: "friend01", referrer_session_hash: "f".repeat(64), referred_session_hash: HASH, total_assets: 123_000, zakat_due: 3_100,
    })]);
    expect(credited).toEqual([expect.objectContaining({ p_referral_code: "friend01", p_assets: 123_000, p_zakat: 3_100 })]);
  });

  it("credits a link once for a repeated estimate", async () => {
    await fn.send({ ...estimate, referredBy: "friend01" });
    await fn.send({ ...estimate, referredBy: "friend01" });
    expect(credited).toHaveLength(1);
  });

  it("credits a person once when they use the link again in a new tab", async () => {
    const invited = { ...estimate, referredBy: "friend01", inviteVisitor: "c".repeat(64) };
    await fn.send(invited);
    await fn.send({ ...invited, sessionHash: "b".repeat(64) });
    expect(credited).toHaveLength(1);
    expect(fn.db.rows("referrals")).toEqual([expect.objectContaining({ referred_session_hash: "c".repeat(64) })]);
  });

  it("credits a link that was opened after today's estimate was counted", async () => {
    await fn.send(estimate);
    const response = await fn.send({ ...estimate, referredBy: "friend01" });
    expect(await response.json()).toEqual({ success: true, referralSettled: true });
    expect(credited).toHaveLength(1);
    expect(fn.db.rows("zakat_anonymous_events")).toHaveLength(1);
  });

  it.each(["select referral_aggregates", "select referrals", "insert referrals"])("asks the browser to keep the invite when %s fails, and records it next time", async (call) => {
    fn.db.failing.add(call);
    expect(await (await fn.send({ ...estimate, referredBy: "friend01" })).json()).toEqual({ success: true, referralSettled: false });
    fn.db.failing.clear();
    expect(await (await fn.send({ ...estimate, referredBy: "friend01" })).json()).toEqual({ success: true, referralSettled: true });
    expect(credited).toHaveLength(1);
  });

  it.each(["unknown1", "x".repeat(21), 5, ""])("ignores the code %s but still counts the estimate", async (referredBy) => {
    const response = await fn.send({ ...estimate, referredBy });
    expect(response.status).toBe(200);
    expect(fn.db.rows("referrals")).toEqual([]);
    expect(credited).toEqual([]);
    expect(added).toHaveLength(3);
  });
});

describe("who may call it", () => {
  it("answers a browser's preflight request", async () => {
    const response = await fn.send(undefined, { method: "OPTIONS" });
    expect(response.headers.get("access-control-allow-origin")).toBe(ORIGIN);
  });

  it.each([
    ["https://www.zakatflow.org", "https://www.zakatflow.org"],
    ["https://preview-1.lovable.app", "https://preview-1.lovable.app"],
    ["https://evil.example", ORIGIN],
    ["https://zakatflow.org.evil.example", ORIGIN],
    ["https://evil.example/.lovable.app", ORIGIN],
  ])("allows %s as %s", async (origin, allowed) => {
    const response = await fn.send(estimate, { headers: { origin } });
    expect(response.headers.get("access-control-allow-origin")).toBe(allowed);
  });
});
