/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import path from "node:path";
import { vi } from "vitest";
import { runtime } from "./fakes/runtime";
import { ANON_KEY, FakeDatabase, SERVICE_KEY } from "./fakes/supabase";

/** The website's functions, and the copies that Lovable deploys from the repository root. */
export const WEB_FUNCTIONS = path.resolve(__dirname, "../../supabase/functions");
export const ROOT_FUNCTIONS = path.resolve(__dirname, "../../../../supabase/functions");

export const ORIGIN = "https://zakatflow.org";

export interface EdgeFunction {
  db: FakeDatabase;
  env: Record<string, string | undefined>;
  fetch: ReturnType<typeof vi.fn<typeof fetch>>;
  /** Everything the function has logged so far, as one text. */
  logs(): string;
  send(body?: unknown, options?: { method?: string; headers?: Record<string, string> }): Promise<Response>;
}

/** Loads a function as it would start on the server, with an empty database and no network. */
export async function loadFunction(name: string, root = WEB_FUNCTIONS): Promise<EdgeFunction> {
  const db = (runtime.database = new FakeDatabase());
  const env = (runtime.env = {
    SUPABASE_URL: "https://project.example",
    SUPABASE_ANON_KEY: ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY,
  } as Record<string, string | undefined>);
  runtime.handler = undefined;

  const network = vi.fn<typeof fetch>(async url => { throw new Error(`Unexpected request to ${url}`); });
  vi.stubGlobal("fetch", network);
  vi.stubGlobal("setInterval", vi.fn());
  vi.stubGlobal("Deno", {
    env: { get: (key: string) => env[key] },
    serve: (handler: typeof runtime.handler) => { runtime.handler = handler; },
  });

  const lines: string[] = [];
  const record = (...parts: unknown[]) => {
    lines.push(parts.map(part => part instanceof Error ? part.message : typeof part === "string" ? part : JSON.stringify(part)).join(" "));
  };
  for (const level of ["log", "warn", "error"] as const) vi.spyOn(console, level).mockImplementation(record);

  vi.resetModules();
  await import(/* @vite-ignore */ path.join(root, name, "index.ts"));

  return {
    db, env, fetch: network,
    logs: () => lines.join("\n"),
    send: async (body, { method = "POST", headers = {} } = {}) => runtime.handler!(new Request(`https://project.example/functions/v1/${name}`, {
      method,
      headers: { origin: ORIGIN, "content-type": "application/json", ...headers },
      body: method === "POST" && body !== undefined ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined,
    })),
  };
}

export const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
