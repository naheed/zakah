import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCorsHeaders } from "../_shared/domainConfig.ts";
import { fetchSpotPrices, type NisabRow } from "./spotPrices.ts";

// Historical prices up to 2026-02-20, when this source stopped updating. Used for backfill only.
const HISTORY_CSV_URL = "https://www.freegoldapi.com/data/gold_silver_ratio_enriched.csv";

serve(async (req) => {
    const origin = req.headers.get("origin");
    const corsHeaders = getCorsHeaders(origin);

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
            const lines = (await response.text()).trim().split("\n")
                .filter(line => /^\d{4}-\d{2}-\d{2},/.test(line))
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
                    meta: { source: "freegoldapi", ratio }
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
