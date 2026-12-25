// @vitest-environment node
/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const KEY = "test-gemini-key";
const PNG = "iVBORw0KGgoAAAA";
const statement = { documentBase64: PNG, mimeType: "image/png", documentType: "Jane Doe Chase 4417.png" };

const server = vi.hoisted(() => ({ handler: undefined as undefined | ((req: Request) => Promise<Response>) }));
vi.mock("https://deno.land/std@0.168.0/http/server.ts", () => ({ serve: (handler: typeof server.handler) => { server.handler = handler; } }));
vi.mock("https://esm.sh/@supabase/supabase-js@2.49.1", () => ({ createClient: vi.fn() }));

const network = vi.fn<typeof fetch>();
let logs: string[];

beforeEach(() => {
  logs = [];
  network.mockReset();
  vi.stubGlobal("fetch", network);
  vi.stubGlobal("setInterval", vi.fn());
  vi.stubGlobal("Deno", { env: { get: (name: string) => (name === "GEMINI_API_KEY" ? KEY : undefined) } });
  for (const level of ["log", "warn", "error"] as const) {
    vi.spyOn(console, level).mockImplementation((...parts) => {
      logs.push(parts.map(part => (part instanceof Error ? `${part.stack} ${part.message}` : String(part))).join(" "));
    });
  }
  vi.resetModules();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// Lovable deploys the copy in the repository root, so both must behave the same
const copies = {
  website: path.resolve(__dirname, "../../../supabase/functions"),
  "repository root": path.resolve(__dirname, "../../../../../supabase/functions"),
};

async function send(copy: keyof typeof copies, body: string) {
  await import(/* @vite-ignore */ path.join(copies[copy], "parse-financial-document/index.ts"));
  const response = await server.handler!(new Request("https://project.example/parse-financial-document", { method: "POST", body }));
  return { status: response.status, body: await response.text() };
}

for (const copy of Object.keys(copies) as (keyof typeof copies)[]) {
  it(`${copy}: a failed connection reveals neither the key nor the file name`, async () => {
    // Deno names the URL when a request fails
    network.mockImplementation(async url => { throw new TypeError(`error sending request for url (${url}): connection reset`); });
    const answer = await send(copy, JSON.stringify(statement));
    expect(answer).toEqual({ status: 500, body: JSON.stringify({ error: "Failed to process document" }) });
    expect(new Headers(network.mock.calls[0][1]!.headers).get("x-goog-api-key")).toBe(KEY);
    expect(String(network.mock.calls[0][0])).not.toContain(KEY);
    expect(logs.join("\n")).not.toMatch(/test-gemini-key|Jane|4417/);
  });

  it(`${copy}: an error from Google is not passed on, and only its code is logged`, async () => {
    network.mockResolvedValue(new Response(JSON.stringify({ error: { status: "INVALID_ARGUMENT", message: `Consumer 'api_key:${KEY}'` } }), { status: 400 }));
    const answer = await send(copy, JSON.stringify(statement));
    expect(answer).toEqual({ status: 400, body: JSON.stringify({ error: "Failed to process document" }) });
    expect(logs.join("\n")).toContain("INVALID_ARGUMENT");
    expect(logs.join("\n")).not.toContain(KEY);
  });

  it(`${copy}: a request that cannot be read is not quoted`, async () => {
    const answer = await send(copy, "Jane Doe 4417");
    expect(answer.status).toBe(500);
    expect(answer.body + logs.join("\n")).not.toMatch(/Jane|4417/);
  });
}
