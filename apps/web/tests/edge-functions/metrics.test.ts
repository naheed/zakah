// @vitest-environment node
/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadFunction, type EdgeFunction } from "./harness";

const METRICS = { v_health: [{ problem: "old_prices", is_now: false }], v_daily_usage: [{ metric_name: "tool_call", count: 3 }] };
const KEY = { "x-metrics-key": "a long random key" };
const google = (email: string, email_verified: unknown = true) => [{ provider: "google", identity_data: { email, email_verified } }];

let fn: EdgeFunction;
let asked: unknown[];
beforeEach(async () => {
  vi.useFakeTimers({ now: new Date("2026-03-31T12:00:00Z"), toFake: ["Date"] });
  fn = await loadFunction("metrics");
  asked = [];
  fn.db.rpcs.read_metrics = ({ p_since }) => { asked.push(p_since); return METRICS; };
  Object.assign(fn.env, { METRICS_KEY: KEY["x-metrics-key"], METRICS_ADMINS: "owner@example.com, Second@example.com" });
});

describe("a person", () => {
  const open = async (identities?: ReturnType<typeof google>) => {
    fn.db.users.token = { id: "a", email: "owner@example.com", identities };
    return fn.send({}, { headers: { authorization: "Bearer token" } });
  };

  it.each(["owner@example.com", "Owner@Example.com", "second@example.com"])("on the list sees the totals: %s", async (email) => {
    const response = await open(google(email));
    expect(await response.json()).toEqual(METRICS);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it.each([
    ["another Google account", google("other@example.com")],
    ["an address that Google has not checked", google("owner@example.com", false)],
    ["an address that came with a password", [{ provider: "email", identity_data: { email: "owner@example.com", email_verified: true } }]],
    ["no identity", undefined],
  ])("is refused with %s", async (_what, identities) => {
    expect((await open(identities)).status).toBe(403);
    expect(asked).toEqual([]);
  });

  it("is refused when the list is empty, also without an address", async () => {
    fn.env.METRICS_ADMINS = undefined;
    expect((await open(google("owner@example.com"))).status).toBe(403);
    expect((await open(google(""))).status).toBe(403);
  });
});

describe("a key", () => {
  it("opens the totals of the last 30 days", async () => {
    expect(await (await fn.send(undefined, { headers: KEY })).json()).toEqual(METRICS);
    expect(asked).toEqual(["2026-03-01"]);
  });

  it("gives one view since a day", async () => {
    expect(await (await fn.send({ since: "2026-01-01", view: "v_health" }, { headers: KEY })).json()).toEqual({ v_health: METRICS.v_health });
    expect(asked).toEqual(["2026-01-01"]);
  });

  it.each([{ view: "zakat_calculations" }, { view: "constructor" }, { since: "yesterday" }, { since: "2026-13-01" }, { since: 5 }])("does not open %j", async (body) => {
    expect((await fn.send(body, { headers: KEY })).status).toBe(400);
  });

  it.each([["none", {}], ["a wrong one", { "x-metrics-key": "x" }], ["an empty one", { "x-metrics-key": "" }]])("is needed: %s", async (_what, headers) => {
    expect((await fn.send({}, { headers })).status).toBe(401);
    fn.env.METRICS_KEY = "";
    expect((await fn.send({}, { headers })).status).toBe(401);
    expect(asked).toEqual([]);
  });
});

it("does not say why reading failed", async () => {
  fn.db.failing.add("rpc read_metrics");
  const response = await fn.send({}, { headers: KEY });
  expect(response.status).toBe(500);
  expect(await response.json()).toEqual({ error: "Internal server error" });
});
