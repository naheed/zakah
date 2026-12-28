/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { expect, it } from "vitest";
import { addUp, fillDays, getLatest, getReliability, getZakatDue, type Usage } from "./metrics";

const call: Usage = { event_date: "2026-03-01", surface: "claude", metric_name: "tool_call", dim_1: "add_asset", dim_2: "ok", count: 3, error_count: 0, average_ms: 100 };

it("adds up rows by name, the largest first", () => {
  expect(addUp([call, { ...call, dim_1: "calculate_zakat", count: 4 }, call], row => row.dim_1, row => row.count)).toEqual([
    { name: "add_asset", value: 6 }, { name: "calculate_zakat", value: 4 }]);
});

it("weighs the average time by the number of calls, and leaves out calls without a time", () => {
  expect(getReliability([call, { ...call, dim_2: "error", count: 1, error_count: 1, average_ms: 500 }, { ...call, count: 6, average_ms: null }], row => row.dim_1)).toEqual([
    { name: "add_asset", count: 10, errors: 1, averageMs: 200 }]);
  expect(getReliability([{ ...call, average_ms: null }], row => row.dim_1)[0].averageMs).toBeNull();
});

it("shows days without estimates as 0, also over the end of a month", () => {
  expect(fillDays([{ event_date: "2026-03-01", estimates: 2 }, { event_date: "2026-03-01", estimates: 3 }], "2026-02-27", "2026-03-02")).toEqual([
    { name: "2026-02-27", value: 0 }, { name: "2026-02-28", value: 0 }, { name: "2026-03-01", value: 5 }, { name: "2026-03-02", value: 0 }]);
});

it("uses only the newest month of numbers that are in steps of 5", () => {
  const rows = [{ month: "2026-02-01", n: 5 }, { month: "2026-03-01", n: 10 }, { month: "2026-01-01", n: 5 }];
  expect(getLatest(rows)).toEqual({ month: "2026-03-01", rows: [rows[1]] });
  expect(getLatest([])).toEqual({ month: undefined, rows: [] });
});

it("says when the Zakat of a month is not known, or not all of it", () => {
  const [web, chat, few] = [{ zakat_due_usd: 1000 }, { zakat_due_usd: 0 }, { zakat_due_usd: null }];
  expect(getZakatDue([web, chat])).toEqual({ amount: 1000, isAtLeast: false });
  expect(getZakatDue([web, few])).toEqual({ amount: 1000, isAtLeast: true });
  expect(getZakatDue([few, few])).toEqual({ amount: null, isAtLeast: true });
});
