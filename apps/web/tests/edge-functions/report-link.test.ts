// @vitest-environment node
/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
/** Report links from the MCP server's encryption, through the function, to the website that opens them. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { encryptForLink, LINK_DAYS as SERVER_LINK_DAYS } from "../../../mcp-server/src/link_keys";
import { LINK_DAYS } from "../../supabase/functions/_shared/reportLinks";
import { loadFunction, type EdgeFunction } from "./harness";

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/runtimeClient", () => ({ supabase: { functions: { invoke } } }));

const REPORT = { checkingAccounts: 43210, madhab: "hanafi", email: "é ₤" };
const MADE_ON = "2026-12-26T12:00:00Z";

let fn: EdgeFunction;
beforeEach(async () => {
  vi.useFakeTimers({ now: new Date(MADE_ON), toFake: ["Date"] });
  fn = await loadFunction("report-link");
  invoke.mockReset();
  invoke.mockImplementation(async (_name: string, { body }: { body: unknown }) => {
    const response = await fn.send(body);
    return response.ok ? { data: await response.json(), error: null } : { data: null, error: { context: response } };
  });
  vi.stubGlobal("window", {});
});
afterEach(() => vi.useRealTimers());

const ask = async (body: unknown) => (await fn.send(body)).json();
const makeLink = async (report: unknown = REPORT) => encryptForLink(JSON.stringify(report), await ask({ action: "today" }));

/** Opens a link in a page that has just loaded. */
async function openPage(link: string) {
  vi.resetModules();
  window.zakatReportLink = link;
  const page = await import("@/lib/reportLink");
  return { ...page, result: await page.openReportLink() };
}

describe("an encrypted link", () => {
  it.each([[{ checkingAccounts: -5 }], [{ checkingAccounts: "5" }], [{ madhab: "unknown" }], [["list"]]])("does not open %j, which is not a report", async (report) => {
    expect((await openPage(await makeLink(report))).result).toEqual({ problem: "damaged" });
  });

  it("opens the report on the website, and says until when", async () => {
    const link = await makeLink();
    const { result, takeOpenedLink } = await openPage(link);
    expect(result).toEqual({ report: REPORT, ref: { day: "2026-12-26", point: link.split(".")[1], lastDay: "2027-03-26" } });
    expect(takeOpenedLink()).toEqual(result);
    expect(takeOpenedLink()).toBeNull();
    expect(window.zakatReportLink).toBeUndefined();
  });

  it("never gives the function the report, and stores nothing about the link", async () => {
    const link = await makeLink();
    await openPage(link);
    const sent = JSON.stringify(invoke.mock.calls);
    expect(sent).not.toContain(link.split(".")[2]);
    expect(Object.keys(fn.db.tables).filter(table => fn.db.rows(table).length > 0)).toEqual(["report_link_keys"]);
    expect(fn.db.rows("report_link_keys")).toHaveLength(1);
    expect(fn.logs()).toBe("");
  });

  it("opens for 90 days, and then never again, because its key is deleted", async () => {
    expect(SERVER_LINK_DAYS).toBe(LINK_DAYS);
    const link = await makeLink();
    vi.setSystemTime(new Date("2027-03-26T23:59:59Z"));
    expect((await openPage(link)).result).toHaveProperty("report");
    vi.setSystemTime(new Date("2027-03-27T00:00:01Z"));
    expect((await openPage(link)).result).toEqual({ problem: "expired" });
    expect(fn.db.rows("report_link_keys")).toEqual([]);
  });

  it("expires even when the old key could not be deleted", async () => {
    const link = await makeLink();
    fn.db.failing.add("delete report_link_keys");
    vi.setSystemTime(new Date("2027-04-01T00:00:00Z"));
    expect((await openPage(link)).result).toEqual({ problem: "expired" });
  });

  it("can be turned off, without closing the other links of that day", async () => {
    const [link, other] = [await makeLink(), await makeLink()];
    const { result, turnOffLink } = await openPage(link);
    if (!result || !("report" in result)) throw new Error("The link did not open");
    expect(await turnOffLink(result.ref!)).toBe(true);
    expect(await turnOffLink(result.ref!)).toBe(true);
    expect((await openPage(link)).result).toEqual({ problem: "off" });
    expect((await openPage(other)).result).toHaveProperty("report");
  });

  it("says when it could not be turned off", async () => {
    const { turnOffLink } = await openPage(await makeLink());
    fn.db.failing.add("upsert report_links_off");
    expect(await turnOffLink({ day: "2026-12-26", point: "A".repeat(43), lastDay: "" })).toBe(false);
  });

  it("is damaged when a character is changed or missing, or its key does not exist", async () => {
    const link = await makeLink();
    const [day, point, encrypted] = link.split(".");
    const swap = (text: string) => (text[5] === "A" ? "B" : "A");
    for (const broken of [
      link.slice(0, -4),
      `${day}.${point}`,
      `${day}.${point.slice(0, 5)}${swap(point)}${point.slice(6)}.${encrypted}`,
      `${day}.${point}.${encrypted.slice(0, 5)}${swap(encrypted)}${encrypted.slice(6)}`,
      `${day}.${"A".repeat(43)}.${encrypted}`,
      `20261225.${point}.${encrypted}`,
      `20261399.${point}.${encrypted}`,
    ]) {
      expect((await openPage(broken)).result, broken).toEqual({ problem: "damaged" });
    }
  });

  it("can be tried again when the server can't be reached or its database fails", async () => {
    const link = await makeLink();
    for (const call of ["select report_link_keys", "select report_links_off"]) {
      fn.db.failing.add(call);
      expect((await openPage(link)).result).toEqual({ problem: "unreachable" });
      fn.db.failing.clear();
    }
    invoke.mockResolvedValueOnce({ data: null, error: new Error("offline") });
    expect((await openPage(link)).result).toEqual({ problem: "unreachable" });
    expect((await openPage(link)).result).toHaveProperty("report");
  });
});

describe("anything else", () => {
  it.each(["", "1", "not-a-report", btoa(JSON.stringify({ checkingAccounts: 5 }))])("is not a report link: %s", async link => {
    expect((await openPage(link)).result).toEqual({ problem: "damaged" });
    expect(invoke).not.toHaveBeenCalled();
  });
});

describe("the function", () => {
  it("gives every request of one day the same key, and never the private one", async () => {
    const answers = await Promise.all([ask({ action: "today" }), ask({ action: "today" })]);
    expect(answers[0]).toEqual({ day: "2026-12-26", publicKey: expect.stringMatching(/^[\w-]{43}$/) });
    expect(answers[1]).toEqual(answers[0]);
    expect(fn.db.rows("report_link_keys")).toHaveLength(1);
  });

  it.each([
    ["not json"], [null], [{}], [{ action: "read", day: "2026-12-26", point: "A".repeat(43) }],
    [{ action: "open", day: "today", point: "A".repeat(43) }], [{ action: "open", day: "2026-12-26", point: "A" }],
    [{ action: "turn-off", day: "2026-12-26" }],
  ])("refuses %j", async body => {
    expect((await fn.send(body)).status).toBe(400);
    expect(fn.db.rows("report_links_off")).toEqual([]);
  });

  it("does not list links for days that have no key", async () => {
    await ask({ action: "turn-off", day: "2030-01-01", point: "A".repeat(43) });
    expect(fn.db.rows("report_links_off")).toEqual([]);
  });
});

describe("the usage counts", () => {
  const counted = () => fn.db.counted.map(({ dim_1, dim_2, error_count }) => [dim_1, dim_2, error_count]);

  it("say what was asked and how it went, and never which link it was", async () => {
    const [, point] = (await makeLink()).split(".");
    const link = { day: "2026-12-26", point };
    await ask({ action: "open", ...link });
    await ask({ action: "turn-off", ...link });
    await ask({ action: "open", ...link });
    await ask({ action: "open", ...link, day: "2026-01-01" });
    await ask({ action: "open", ...link, day: "2026-12-25" });
    await ask({ action: point });
    await vi.waitFor(() => expect(counted()).toEqual([
      ["today", "ok", 0], ["open", "open", 0], ["turn_off", "off", 0], ["open", "off", 0], ["open", "expired", 0], ["open", "damaged", 0]]));
    expect(JSON.stringify(fn.db.counted)).not.toContain(point);
    expect(fn.logs()).not.toContain(point);
    expect(fn.db.counted[1]).toEqual({ event_date: "2026-12-26", surface: "web", metric_name: "report_link", dim_1: "open", dim_2: "open", error_count: 0 });
  });

  it("have the failures of our server", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fn.db.failing.add("select report_link_keys");
    await ask({ action: "today" });
    await vi.waitFor(() => expect(counted()).toEqual([["today", "error", 1]]));
  });

  it("never keep a link from opening", async () => {
    const link = await makeLink();
    fn.db.failing.add("rpc increment_counters");
    expect((await openPage(link)).result).toMatchObject({ report: REPORT });
    fn.db.rpcs.increment_counters = () => { throw new Error("down"); };
    fn.db.failing.clear();
    expect((await openPage(link)).result).toMatchObject({ report: REPORT });
  });
});
