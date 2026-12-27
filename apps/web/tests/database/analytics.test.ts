// @vitest-environment node
/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
/** What the counters accept, what the views show, and what a dashboard or an agent can't reach. */
import type { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDatabase } from "./database";

let db: PGlite;
beforeAll(async () => { db = await createDatabase(); }, 60_000);
beforeEach(() => db.exec("BEGIN"));
afterEach(() => db.exec("ROLLBACK"));

const rows = async (sql: string) => (await db.query<Record<string, unknown>>(sql)).rows;
const as = (role: string) => db.exec(`SET LOCAL ROLE ${role}`);
/** What Postgres says when it refuses. The transaction can go on after it. */
const refusal = async (sql: string) => {
  await db.exec("SAVEPOINT attempt");
  const message = await db.exec(sql).then(() => "accepted", (error: Error) => error.message);
  await db.exec("ROLLBACK TO attempt");
  return message;
};
const add = (...counts: object[]) => `SELECT public.increment_counters('${JSON.stringify(counts)}')`;
const call = { event_date: "2026-12-27", surface: "claude", metric_name: "tool_call", dim_1: "calculate_zakat", dim_2: "ok" };
const method = { event_date: "2026-12-01", surface: "web", metric_name: "estimate_method", dim_1: "hanafi" };

const addPeople = (count: number) => db.exec(`
  INSERT INTO auth.users (id, email) SELECT ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'person' || n || '@example.com' FROM generate_series(1, ${count}) n;`);
const addReports = (from: number, to: number, date: string) => db.exec(`
  INSERT INTO public.zakat_calculations (user_id, name, year_type, year_value, form_data, created_at)
  SELECT ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'x', 'gregorian', 2026, '{}', '${date}' FROM generate_series(${from}, ${to}) n;`);

describe("adding counts", () => {
  beforeEach(() => as("service_role"));

  it("adds to the same row, also twice in one request", async () => {
    await db.exec(add(call, { ...call, count: 2, error_count: 1, total_ms: 90 }));
    await db.exec(add({ ...call, total_ms: 30 }));
    expect(await rows("SELECT count::int, error_count::int, total_ms::int FROM analytics.daily_counters")).toEqual([{ count: 4, error_count: 1, total_ms: 120 }]);
  });

  it.each([
    ["an email address", { dim_1: "me@example.com" }], ["a sentence", { dim_1: "I have cash" }], ["an amount", { dim_2: "12345" }],
    ["a long code", { dim_1: "a".repeat(64) }], ["a name", { dim_1: "Jane" }], ["no day", { event_date: null }], ["a negative count", { count: -1 }],
  ])("refuses %s", async (_what, change) => {
    expect(await refusal(add({ ...call, ...change }))).toMatch(/violates (check|not-null) constraint/);
  });

  it("keeps methods only by month, so that a day can't connect one to a usage record", async () => {
    expect(await refusal(add({ ...method, event_date: "2026-12-27" }))).toContain("estimate_choices_are_monthly");
    expect(await refusal(add(method))).toBe("accepted");
  });

  it("has no column for a person, a session or a time", async () => {
    await db.exec("RESET ROLE");
    const columns = await rows("SELECT column_name AS name FROM information_schema.columns WHERE table_schema = 'analytics' AND table_name = 'daily_counters' ORDER BY ordinal_position");
    expect(columns.map(({ name }) => name)).toEqual(["event_date", "surface", "metric_name", "dim_1", "dim_2", "count", "error_count", "total_ms"]);
  });

  it("does not add the method to usage records", async () => {
    await db.exec("RESET ROLE");
    const columns = await rows("SELECT column_name AS name FROM information_schema.columns WHERE table_name = 'zakat_anonymous_events'");
    expect(columns.map(({ name }) => name).sort()).toEqual(["created_at", "event_date", "id", "session_hash", "source", "total_assets", "zakat_due"]);
  });
});

describe.each(["anon", "authenticated"])("%s, as a browser is", (role) => {
  it.each([
    ["add counts", add(call)],
    ["change the public totals", "SELECT public.increment_usage_aggregate('all_time', 'all', 1, 1)"],
    ["change the totals of an invite", "SELECT public.increment_referral_aggregate('a', 'b', NULL, 1, 1)"],
    ["read the counters", "SELECT * FROM analytics.daily_counters"],
    ["read a view", "SELECT * FROM analytics.v_daily_usage"],
  ])("can't %s", async (_what, sql) => {
    await as(role);
    expect(await refusal(sql)).toMatch(/permission denied/);
  });
});

describe("analytics_reader", () => {
  it("reads every view", async () => {
    const views = (await rows("SELECT viewname AS name FROM pg_views WHERE schemaname = 'analytics'")).map(({ name }) => name);
    expect(views.length).toBeGreaterThanOrEqual(10);
    await as("analytics_reader");
    for (const view of views) expect([view, await refusal(`SELECT * FROM analytics.${view}`)]).toEqual([view, "accepted"]);
  });

  it("reads no table, neither ours nor the accounts", async () => {
    const tables = await rows("SELECT schemaname || '.' || tablename AS name FROM pg_tables WHERE schemaname IN ('public', 'auth', 'analytics')");
    expect(tables.length).toBeGreaterThan(20);
    await as("analytics_reader");
    for (const { name } of tables) expect([name, await refusal(`SELECT * FROM ${name}`)]).toEqual([name, expect.stringMatching(/permission denied/)]);
  });

  it.each([
    add(call), "INSERT INTO analytics.daily_counters DEFAULT VALUES", "SELECT public.increment_usage_aggregate('all_time', 'all', 1, 1)",
    "SELECT public.increment_referral_aggregate('a', 'b', NULL, 1, 1)", "CREATE TABLE analytics.mine (id int)",
  ])("can't run %s", async (sql) => {
    await as("analytics_reader");
    expect(await refusal(sql)).toMatch(/permission denied/);
  });

  it("can't sign in until it gets a password, and then only reads, for up to 10 seconds", async () => {
    expect(await rows("SELECT rolcanlogin, rolsuper, rolbypassrls, rolconfig FROM pg_roles WHERE rolname = 'analytics_reader'")).toEqual([
      { rolcanlogin: false, rolsuper: false, rolbypassrls: false, rolconfig: ["default_transaction_read_only=on", "statement_timeout=10s"] }]);
  });

  it("sees no column that could identify a person, a session or a link", async () => {
    const columns = await rows("SELECT column_name AS name FROM information_schema.columns c JOIN pg_views v ON v.viewname = c.table_name WHERE v.schemaname = 'analytics' AND c.table_schema = 'analytics'");
    for (const { name } of columns) expect(name).not.toMatch(/user|email|hash|point|key|token|created_at|updated_at|_id$|^id$/);
  });
});

describe("what the views say", () => {
  it("shows methods, countries and the nisab in steps of 5, apart from each other", async () => {
    await db.exec(add({ ...method, count: 14 }, { ...method, dim_1: "maliki", count: 4 }, { ...method, metric_name: "estimate_country", dim_1: "gb", count: 5 }, call));
    expect(await rows("SELECT choice, value, estimates_at_least::int AS n FROM analytics.v_monthly_estimate_choices ORDER BY 1")).toEqual([
      { choice: "country", value: "gb", n: 5 }, { choice: "method", value: "hanafi", n: 10 }]);
    expect(await rows("SELECT metric_name FROM analytics.v_daily_usage")).toEqual([{ metric_name: "tool_call" }]);
  });

  it("gives the average time and the errors of a tool", async () => {
    await db.exec(add({ ...call, dim_2: "error", count: 4, error_count: 4, total_ms: 1000 }));
    expect(await rows("SELECT dim_1, count::int, error_count::int, average_ms::int FROM analytics.v_daily_usage")).toEqual([{ dim_1: "calculate_zakat", count: 4, error_count: 4, average_ms: 250 }]);
  });

  it("counts estimates, and adds up their Zakat only from 5 on", async () => {
    await db.exec(`INSERT INTO public.zakat_anonymous_events (session_hash, event_date, total_assets, zakat_due, source)
      SELECT source || n, '2026-12-05', 10000, CASE WHEN n > 1 THEN 300 ELSE 0 END, source FROM generate_series(1, 5) n, unnest(ARRAY['web', 'claude']) source WHERE source = 'web' OR n < 5`);
    expect(await rows("SELECT surface, estimates::int, estimates_with_zakat_due::int AS due, zakat_due_usd::int AS usd FROM analytics.v_monthly_north_star ORDER BY 1")).toEqual([
      { surface: "claude", estimates: 4, due: null, usd: null }, { surface: "web", estimates: 5, due: 4, usd: 1200 }]);
    expect(await rows("SELECT surface, estimates::int FROM analytics.v_daily_calculations_by_surface ORDER BY 1")).toEqual([{ surface: "claude", estimates: 4 }, { surface: "web", estimates: 5 }]);
  });

  it("shows accounts that came back the next year, in steps of 5", async () => {
    await addPeople(13);
    await addReports(1, 6, "2025-03-01");
    await addReports(1, 13, "2026-02-01");
    await addReports(1, 13, "2026-02-09");
    expect(await rows("SELECT year, accounts_at_least::int AS accounts, returning_at_least::int AS returning FROM analytics.v_annual_hawl_retention ORDER BY 1")).toEqual([
      { year: 2025, accounts: 5, returning: 0 }, { year: 2026, accounts: 10, returning: 5 }]);
    expect(await rows("SELECT feature, records_at_least::int AS records, accounts_at_least::int AS accounts FROM analytics.v_monthly_feature_adoption ORDER BY month")).toEqual([
      { feature: "reports_saved", records: 5, accounts: 5 }, { feature: "reports_saved", records: 25, accounts: 10 }]);
  });

  it("leaves out storage choices of fewer than 5 accounts", async () => {
    await addPeople(9);
    await db.exec(`INSERT INTO public.user_profiles (id, persistence_mode) SELECT id, CASE WHEN email < 'person7' THEN 'managed' ELSE 'sovereign' END FROM auth.users
      ON CONFLICT (id) DO UPDATE SET persistence_mode = excluded.persistence_mode`);
    expect(await rows("SELECT storage_mode, accounts_at_least::int AS n FROM analytics.v_storage_and_encryption_modes")).toEqual([{ storage_mode: "managed", n: 5 }]);
  });

  it("counts a person who came through an invite once, in their first month", async () => {
    await db.exec(`INSERT INTO public.referrals (referrer_session_hash, referral_code, referred_session_hash, created_at)
      SELECT 'r', 'c', 'p' || n, month::timestamptz FROM generate_series(1, 7) n, unnest(ARRAY['2026-01-05', '2026-02-05']) month`);
    expect(await rows("SELECT month::text, people_at_least::int AS n FROM analytics.v_monthly_invites")).toEqual([{ month: "2026-01-01", n: 5 }]);
  });

  it("says how old the gold and silver prices are", async () => {
    await db.exec("INSERT INTO public.nisab_values (date, gold_price, silver_price) VALUES ((now() AT TIME ZONE 'UTC')::date - 3, 1, 1), ((now() AT TIME ZONE 'UTC')::date - 9, 1, 1)");
    expect(await rows("SELECT days_stale FROM analytics.v_nisab_freshness")).toEqual([{ days_stale: 3 }]);
  });

  it("adds up opened and turned-off report links", async () => {
    const opened = { event_date: "2026-12-27", surface: "web", metric_name: "report_link", dim_1: "open", dim_2: "open" };
    await db.exec(add(opened, opened, { ...opened, dim_1: "turn_off", dim_2: "off" }));
    expect(await rows("SELECT action, status, requests::int FROM analytics.v_encrypted_report_links_daily ORDER BY 1")).toEqual([
      { action: "open", status: "open", requests: 2 }, { action: "turn_off", status: "off", requests: 1 }]);
  });

  it("explains every view, for people and agents that look at the database", async () => {
    expect(await rows("SELECT viewname FROM pg_views WHERE schemaname = 'analytics' AND obj_description(('analytics.' || viewname)::regclass) IS NULL")).toEqual([]);
  });
});
