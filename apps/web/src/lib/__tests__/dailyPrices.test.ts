// @vitest-environment node
/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeDatabase, SERVICE_KEY } from "../../../tests/edge-functions/fakes/supabase";
import { runtime } from "../../../tests/edge-functions/fakes/runtime";

vi.mock("https://deno.land/std@0.168.0/http/server.ts", () => ({ serve: (handler: typeof runtime.handler) => { runtime.handler = handler; } }));
vi.mock("https://esm.sh/@supabase/supabase-js@2", () => import("../../../tests/edge-functions/fakes/supabase"));

const NOW = new Date("2026-03-15T12:00:00Z");
const minutesAgo = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000).toISOString();
const today = { date: "2026-03-15", gold_price: 3000, silver_price: 30, updated_at: minutesAgo(30), meta: null };
const HISTORY = "date,price,currency,ratio\n2026-02-20,2000,USD,100\n";

// Lovable deploys the copy in the repository root, so both must behave the same
describe.each([
  ["website", path.resolve(__dirname, "../../../supabase/functions")],
  ["repository root", path.resolve(__dirname, "../../../../../supabase/functions")],
])("daily prices, %s copy", (_name, root) => {
  const network = vi.fn<typeof fetch>();
  let db: FakeDatabase;

  beforeEach(async () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
    db = runtime.database = new FakeDatabase();
    network.mockReset();
    network.mockImplementation(async url => new Response(String(url).endsWith(".csv") ? HISTORY : JSON.stringify({
      price: String(url).includes("XAG") ? 31.5 : 3010.25, currency: "USD", updatedAt: NOW.toISOString(),
    })));
    vi.stubGlobal("fetch", network);
    vi.stubGlobal("Deno", {
      env: { get: (name: string) => (name === "SUPABASE_SERVICE_ROLE_KEY" ? SERVICE_KEY : "https://project.example") },
      serve: (handler: typeof runtime.handler) => { runtime.handler = handler; },
    });
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.resetModules();
    await import(/* @vite-ignore */ path.join(root, "fetch-daily-nisab/index.ts"));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const send = (body: object, headers: Record<string, string> = {}) => runtime.handler!(new Request("https://project.example/fetch-daily-nisab", {
    method: "POST", headers, body: JSON.stringify(body),
  }));

  it.each([{ mode: "backfill" }, { force: true }])("refuses %o from a visitor", async (body) => {
    for (const headers of [{}, { authorization: "Bearer anon-key" }]) {
      expect((await send(body, headers as Record<string, string>)).status).toBe(403);
    }
    expect(network).not.toHaveBeenCalled();
    expect(db.rows("nisab_values")).toEqual([]);
  });

  it("still accepts both with the service key", async () => {
    const owner = { authorization: `Bearer ${SERVICE_KEY}` };
    expect((await send({ mode: "backfill" }, owner)).status).toBe(200);
    expect((await send({ force: true }, owner)).status).toBe(200);
    expect(db.rows("nisab_values")).toMatchObject([{ date: "2026-02-20", gold_price: 2000 }, { date: "2026-03-15", gold_price: 3010.25 }]);
  });

  it("uses the newest day's price, not the row that was written last", async () => {
    db.tables.nisab_values = [today, { ...today, date: "2026-02-20", gold_price: 2000, updated_at: minutesAgo(1) }];
    expect(await (await send({ mode: "daily" })).json()).toMatchObject({ cached: true, latest: { gold_price: 3000 } });
  });

  it("lets anyone refresh a price that is older than an hour", async () => {
    db.tables.nisab_values = [{ ...today, updated_at: minutesAgo(61) }];
    expect(await (await send({ mode: "daily" })).json()).toMatchObject({ success: true, latest: { gold_price: 3010.25 } });
  });
});
