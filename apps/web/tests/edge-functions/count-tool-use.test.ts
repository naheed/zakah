// @vitest-environment node
/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadFunction, type EdgeFunction } from "./harness";

let fn: EdgeFunction;
beforeEach(async () => {
  vi.useFakeTimers({ now: new Date("2026-03-15T12:00:00Z"), toFake: ["Date"] });
  fn = await loadFunction("count-tool-use");
});

const call = { event_date: "2026-03-15", surface: "claude", metric_name: "tool_call", dim_1: "calculate_zakat", dim_2: "ok", count: 3, error_count: 0, total_ms: 450 };
const send = async (...counts: unknown[]) => (await fn.send({ counts })).json();

it("adds what the chat server counted", async () => {
  const limited = { event_date: "2026-03-14", surface: "mcp", metric_name: "rate_limited", count: 2 };
  expect(await send(call, limited)).toEqual({ added: 2 });
  expect(fn.db.counted).toEqual([call, { ...limited, dim_1: "", dim_2: "", error_count: 0, total_ms: 0 }]);
});

describe("leaves out", () => {
  it.each([
    ["an unknown assistant", { surface: "web" }], ["an unknown count", { metric_name: "estimate_method" }], ["a name from every object", { metric_name: "constructor" }],
    ["an unknown tool", { dim_1: "my_tool" }], ["text", { dim_2: "I have $5,000" }], ["tomorrow", { event_date: "2026-03-16" }],
    ["last month", { event_date: "2026-02-15" }], ["a day that doesn't exist", { event_date: "2026-03-1x" }], ["no calls", { count: 0 }],
    ["too many calls", { count: 10_001 }], ["half a call", { count: 1.5 }], ["more errors than calls", { error_count: 4 }], ["a negative time", { total_ms: -1 }],
  ])("%s, and keeps the rest", async (_what, change) => {
    expect(await send({ ...call, ...change }, null, call)).toEqual({ added: 1 });
    expect(fn.db.counted).toEqual([call]);
  });

  it("anything else that is sent with a count", async () => {
    await send({ ...call, prompt: "I have $5,000", methodology: "hanafi" });
    expect(fn.db.counted).toEqual([call]);
  });
});

it.each([["text", "hello"], ["no list", {}], ["a very long list", { counts: Array(501).fill(call) }]])("refuses %s", async (_what, body) => {
  expect((await fn.send(body)).status).toBe(400);
  expect(fn.db.counted).toEqual([]);
});

it("answers with an error when the counts were not added, so that the chat server keeps them", async () => {
  fn.db.failing.add("rpc increment_counters");
  expect((await fn.send({ counts: [call] })).status).toBe(500);
});
