/**
 * Fetch Daily Nisab Edge Function (Lovable Cloud root mirror)
 *
 * Fetches live gold/silver spot prices (api.gold-api.com with Swissquote BBO fallback)
 * and upserts them into public.nisab_values.
 *
 * Copyright (C) 2026 ZakatFlow — AGPL-3.0-or-later
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { fetchSpotPrices, type NisabRow } from "./spotPrices.ts";

// Historical prices up to 2026-02-20, when this source stopped updating. Used for backfill only.
const HISTORY_CSV_URL = "https://www.freegoldapi.com/data/gold_silver_ratio_enriched.csv";

// Matches apps/web/supabase/functions/_shared/domainConfig.ts so this function stays self-contained.
const ALLOWED_ORIGINS: (string | RegExp)[] = [
  "https://zakatflow.org",
  "https://www.zakatflow.org",
  "https://zakat.vora.dev",
  "https://www.zakat.vora.dev",
  "https://zakahflow.com",
  "https://www.zakahflow.com",
  /^https:\/\/[a-z0-9-]+\.lovableproject\.com$/,
  /^https:\/\/[a-z0-9-]+\.lovable\.app$/,
  "http://localhost:5173",
  "http://localhost:3000",
];
const DEFAULT_ORIGIN = "https://zakatflow.org";

function getCorsHeaders(origin: string | null): Record<string, string> {
  const isAllowed =
    !!origin &&
    ALLOWED_ORIGINS.some((allowed) =>
      typeof allowed === "string" ? origin === allowed : allowed.test(origin)
    );
  return {
    "Access-Control-Allow-Origin": isAllowed ? origin! : DEFAULT_ORIGIN,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  };
}

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req.headers.get("origin"));

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { mode = "daily", force = false } = await req.json().catch(() => ({}));

    // Only the server's own key may rewrite history or skip the cache
    if ((mode === "backfill" || force) && req.headers.get("authorization") !== `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`) {
      return new Response(
        JSON.stringify({ error: "Not allowed" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let updates: NisabRow[];

    if (mode === "backfill") {
      console.log("Starting backfill mode...");
      const response = await fetch(HISTORY_CSV_URL);
      if (!response.ok) throw new Error(`Failed to fetch CSV: ${response.statusText}`);
      const lines = (await response.text())
        .trim()
        .split("\n")
        .filter((line) => /^\d{4}-\d{2}-\d{2},/.test(line))
        .slice(-1000);

      // Use a Map to deduplicate by date (last entry wins)
      const byDate = new Map<string, NisabRow>();
      for (const line of lines) {
        const [date, goldPriceStr, currency, ratioStr] = line.split(",");
        const goldPrice = parseFloat(goldPriceStr);
        const ratio = parseFloat(ratioStr);
        if (isNaN(goldPrice) || isNaN(ratio)) continue;

        byDate.set(date, {
          date,
          gold_price: goldPrice,
          silver_price: goldPrice / ratio,
          currency: currency || "USD",
          meta: { source: "freegoldapi", ratio },
        });
      }
      updates = Array.from(byDate.values());
    } else {
      console.log("Starting daily mode...");
      if (!force) {
        const { data: existing } = await supabaseClient
          .from("nisab_values")
          .select("*")
          .order("date", { ascending: false })
          .limit(1)
          .maybeSingle();

        const refreshedAt = existing?.meta?.fetched_at || existing?.updated_at || existing?.created_at;
        const refreshedMs = refreshedAt ? Date.parse(refreshedAt) : NaN;
        if (existing && Number.isFinite(refreshedMs) && Date.now() - refreshedMs < 60 * 60 * 1000) {
          return new Response(
            JSON.stringify({ success: true, cached: true, processed: 0, latest: existing }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      }
      updates = [await fetchSpotPrices()];
    }

    if (updates.length > 0) {
      const { error } = await supabaseClient
        .from("nisab_values")
        .upsert(updates, { onConflict: "date" });

      if (error) throw error;
    }

    return new Response(
      JSON.stringify({ success: true, processed: updates.length, latest: updates[updates.length - 1] }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: unknown) {
    console.error("[fetch-daily-nisab] Failed to refresh nisab prices:", error);
    return new Response(
      JSON.stringify({ error: "Failed to refresh nisab prices" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
