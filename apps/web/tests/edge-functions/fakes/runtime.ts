/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import type { FakeDatabase } from "./supabase";

export type Handler = (req: Request) => Response | Promise<Response>;

/**
 * What the function under test sees. It lives on globalThis because each test loads the function
 * again, and with it a new copy of these modules.
 */
interface Runtime {
  handler?: Handler;
  env: Record<string, string | undefined>;
  database: FakeDatabase;
}

const holder = globalThis as unknown as { __edgeRuntime?: Runtime };
export const runtime: Runtime = (holder.__edgeRuntime ??= {} as Runtime);
