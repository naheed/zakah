/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { getCorsHeaders } from "../_shared/cors.ts";

/**
 * Gives the totals in docs/analytics/METRIC_DICTIONARY.md to the metrics page, to agents and to the daily check.
 * It only reads, and only the views in "analytics".
 *
 * METRICS_ADMINS: the Google addresses that may open the page, separated by commas.
 * METRICS_KEY: what an agent or the daily check sends as x-metrics-key.
 */
const DEFAULT_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

interface Identity { provider: string; identity_data?: Record<string, unknown> }

/** Google has checked the address of its own identity. An address that came with a password could be anyone's. */
function isAdmin(identities: Identity[] = []): boolean {
  const admins = (Deno.env.get("METRICS_ADMINS") ?? "").split(",").map(address => address.trim().toLowerCase()).filter(Boolean);
  return identities.some(({ provider, identity_data: data }) =>
    provider === "google" && data?.email_verified === true && admins.includes(String(data.email).toLowerCase()));
}

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req.headers.get("origin"));
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const answer = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" } });

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const key = Deno.env.get("METRICS_KEY");
    if (!key || req.headers.get("x-metrics-key") !== key) {
      const token = req.headers.get("Authorization")?.match(/^Bearer (.+)$/)?.[1];
      const user = token && (await createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!).auth.getUser(token)).data.user;
      if (!user) return answer({ error: "Unauthorized" }, 401);
      if (!isAdmin(user.identities)) return answer({ error: "Forbidden" }, 403);
    }

    const { since = new Date(Date.now() - DEFAULT_DAYS * DAY_MS).toISOString().slice(0, 10), view } = await req.json().catch(() => null) ?? {};
    if (typeof since !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(since) || Number.isNaN(Date.parse(since))) return answer({ error: "since must be a day, such as 2026-12-01" }, 400);

    const { data, error } = await createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!).rpc("read_metrics", { p_since: since });
    if (error) throw new Error(error.message);
    if (view === undefined) return answer(data);
    return Object.hasOwn(data, view) ? answer({ [view]: data[view] }) : answer({ error: `view must be one of ${Object.keys(data).join(", ")}` }, 400);
  } catch (error) {
    console.error("[metrics]", error instanceof Error ? error.message : "unknown error");
    return answer({ error: "Internal server error" }, 500);
  }
});
