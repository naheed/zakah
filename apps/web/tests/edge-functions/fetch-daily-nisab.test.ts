// @vitest-environment node
/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadFunction, reply, ROOT_FUNCTIONS, WEB_FUNCTIONS, type EdgeFunction } from "./harness";
import { SERVICE_KEY } from "./fakes/supabase";

/** Only our own server may rewrite prices, so these requests carry its key. */
const asServer = { headers: { authorization: `Bearer ${SERVICE_KEY}` } };

const NOW = new Date("2026-03-15T12:00:00Z");
const minutesAgo = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000).toISOString();

// Lovable deploys the copy in the repository root, so both must behave the same
describe.each([["website", WEB_FUNCTIONS], ["repository root", ROOT_FUNCTIONS]])("fetch-daily-nisab in the %s folder", (_name, root) => {
  let fn: EdgeFunction;
  beforeEach(async () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
    fn = await loadFunction("fetch-daily-nisab", root);
  });

  const livePrices = () => fn.fetch.mockImplementation(async url => reply({
    price: String(url).includes("XAG") ? 31.5 : 3010.25, currency: "USD", updatedAt: NOW.toISOString(),
  }));
  const stored = (minutes: number, meta: object | null = null) => {
    fn.db.tables.nisab_values = [{ date: "2026-03-15", gold_price: 3000, silver_price: 30, updated_at: minutesAgo(minutes), meta }];
  };

  it("saves today's gold and silver price", async () => {
    livePrices();
    expect(await (await fn.send({})).json()).toMatchObject({ success: true, processed: 1, latest: { gold_price: 3010.25, silver_price: 31.5 } });
    expect(fn.db.rows("nisab_values")).toEqual([expect.objectContaining({ date: "2026-03-15", gold_price: 3010.25, silver_price: 31.5, currency: "USD" })]);
  });

  it("reuses prices from the last hour", async () => {
    stored(59);
    expect(await (await fn.send({})).json()).toMatchObject({ cached: true, latest: { gold_price: 3000 } });
    expect(fn.fetch).not.toHaveBeenCalled();
  });

  it.each([["prices are older than an hour", 61, {}], ["a refresh is forced", 5, { force: true }]])(
    "replaces the day's prices when %s", async (_when, age, body) => {
      stored(age);
      livePrices();
      await fn.send(body, asServer);
      expect(fn.db.rows("nisab_values")).toEqual([expect.objectContaining({ gold_price: 3010.25 })]);
    });

  it("keeps the last prices and answers 500 when no source works", async () => {
    stored(600);
    fn.fetch.mockResolvedValue(reply({}, 503));
    const response = await fn.send({});
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Failed to refresh nisab prices" });
    expect(fn.db.rows("nisab_values")).toEqual([expect.objectContaining({ gold_price: 3000 })]);
  });

  it("fills in history, with silver from the gold to silver ratio", async () => {
    fn.fetch.mockResolvedValue(new Response("date,price,currency,ratio\n2026-01-01,2900,USD,100\n2026-01-01,3000,USD,100\n2026-01-02,bad,USD,90\n"));
    expect(await (await fn.send({ mode: "backfill" }, asServer)).json()).toMatchObject({ processed: 1 });
    expect(fn.db.rows("nisab_values")).toEqual([expect.objectContaining({ date: "2026-01-01", gold_price: 3000, silver_price: 30 })]);
  });

  it("allows only our own sites to read the answer", async () => {
    livePrices();
    expect((await fn.send({}, { headers: { origin: "https://evil.example" } })).headers.get("access-control-allow-origin")).toBe("https://zakatflow.org");
    expect((await fn.send({}, { headers: { origin: "https://my-app.lovable.app" } })).headers.get("access-control-allow-origin")).toBe("https://my-app.lovable.app");
  });
});
