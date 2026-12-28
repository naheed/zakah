import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCorsHeaders } from "../_shared/domainConfig.ts";
import { COUNTRY_IDS, METHOD_IDS } from "../_shared/releases.generated.ts";
import { addCounts, oneOf } from "../_shared/usageCounts.ts";

// Maximum reasonable values for validation
const MAX_TOTAL_ASSETS = 100_000_000_000; // $100 billion
const MAX_ZAKAT_DUE = 10_000_000_000; // $10 billion

// Where a calculation was made. The website sends none.
const SOURCES = ["web", "chatgpt", "claude", "mcp"];

serve(async (req) => {
  const origin = req.headers.get('origin');
  const corsHeaders = getCorsHeaders(origin);

  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { sessionHash, totalAssets, zakatDue, referredBy, inviteVisitor, source, methodology, country, isAboveNisab } = await req.json();

    // Validate input
    if (!sessionHash || typeof sessionHash !== "string" || sessionHash.length !== 64) {
      console.error("Invalid session hash format");
      return new Response(
        JSON.stringify({ error: "Invalid session hash" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (typeof totalAssets !== "number" || totalAssets < 0 || totalAssets > MAX_TOTAL_ASSETS) {
      console.error("Invalid totalAssets");
      return new Response(
        JSON.stringify({ error: "Invalid totalAssets value" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (typeof zakatDue !== "number" || zakatDue < 0 || zakatDue > MAX_ZAKAT_DUE) {
      console.error("Invalid zakatDue");
      return new Response(
        JSON.stringify({ error: "Invalid zakatDue value" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Validate that zakatDue doesn't exceed totalAssets (basic sanity check)
    if (zakatDue > totalAssets) {
      console.error("zakatDue exceeds totalAssets");
      return new Response(
        JSON.stringify({ error: "Invalid calculation values" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Round values for additional privacy
    const roundedAssets = Math.round(totalAssets / 1000) * 1000;
    const roundedZakat = Math.round(zakatDue / 100) * 100;

    // Create Supabase client with service role for writes
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const today = new Date().toISOString().split("T")[0];
    const currentMonth = today.substring(0, 7); // YYYY-MM
    const currentYear = today.substring(0, 4); // YYYY

    const surface = SOURCES.includes(source) ? source : "web";

    // Insert event (with deduplication via unique constraint)
    const { error: insertError, data: insertData } = await supabase
      .from("zakat_anonymous_events")
      .upsert(
        {
          session_hash: sessionHash,
          event_date: today,
          total_assets: roundedAssets,
          zakat_due: roundedZakat,
          source: surface,
        },
        { onConflict: "session_hash,event_date", ignoreDuplicates: true }
      )
      .select();

    if (insertError) {
      console.error("Error inserting event:", insertError);
      // Don't fail completely - aggregates can still be updated
    }

    // Check if this was a new insert (not a duplicate)
    const isNewEvent = insertData && insertData.length > 0;
    console.log("Event insert result:", { isNewEvent });

    if (isNewEvent) {
      // A method can reveal religious belief. It is only added to a total for the month, never to the record above,
      // and apart from the country and the nisab. Older websites and chat servers don't send them.
      const choices = [
        methodology !== undefined && ["estimate_method", oneOf(METHOD_IDS, methodology)],
        country !== undefined && ["estimate_country", oneOf(COUNTRY_IDS, country)],
        typeof isAboveNisab === "boolean" && ["estimate_nisab", isAboveNisab ? "reached" : "not_reached"],
      ].filter((choice): choice is string[] => choice !== false);
      if (choices.length > 0) {
        await addCounts(() => supabase, choices.map(([metric_name, dim_1]) => ({ event_date: `${currentMonth}-01`, surface, metric_name, dim_1 })));
      }

      // Update all aggregate periods atomically
      const periods = [
        { period_type: "monthly", period_value: currentMonth },
        { period_type: "yearly", period_value: currentYear },
        { period_type: "all_time", period_value: "all" },
      ];

      for (const period of periods) {
        // Upsert with increment
        const { error: upsertError } = await supabase.rpc("increment_usage_aggregate", {
          p_period_type: period.period_type,
          p_period_value: period.period_value,
          p_assets: roundedAssets,
          p_zakat: roundedZakat,
        });

        if (upsertError) {
          console.error(`Error updating ${period.period_type} aggregate:`, upsertError);
          
          // Fallback: try direct upsert
          const { data: existing } = await supabase
            .from("zakat_usage_aggregates")
            .select("*")
            .eq("period_type", period.period_type)
            .eq("period_value", period.period_value)
            .single();

          if (existing) {
            await supabase
              .from("zakat_usage_aggregates")
              .update({
                unique_sessions: existing.unique_sessions + 1,
                total_assets: existing.total_assets + roundedAssets,
                total_zakat: existing.total_zakat + roundedZakat,
                calculation_count: existing.calculation_count + 1,
                updated_at: new Date().toISOString(),
              })
              .eq("period_type", period.period_type)
              .eq("period_value", period.period_value);
          } else {
            await supabase.from("zakat_usage_aggregates").insert({
              period_type: period.period_type,
              period_value: period.period_value,
              unique_sessions: 1,
              total_assets: roundedAssets,
              total_zakat: roundedZakat,
              calculation_count: 1,
            });
          }
        }
      }
    }

    // Outside the check above: a person can open an invite after today's calculation was already counted
    let referralSettled = true; // Nothing is left to record for the invite, so the browser can forget it
    if (typeof referredBy === "string" && referredBy.length > 0 && referredBy.length <= 20) {
      // The browser's own code for this invite, the same in every tab. Websites opened before it existed don't send one.
      const visitor = typeof inviteVisitor === "string" && inviteVisitor.length === 64 ? inviteVisitor : sessionHash;
      const { data: invite, error: inviteError } = await supabase
        .from("referral_aggregates")
        .select("referrer_session_hash, referrer_user_id")
        .eq("referral_code", referredBy)
        .maybeSingle();
      const { data: earlier, error: earlierError } = await supabase
        .from("referrals")
        .select("id")
        .eq("referral_code", referredBy)
        .eq("referred_session_hash", visitor)
        .limit(1);

      if (inviteError || earlierError) {
        console.error("Error reading referral:", inviteError ?? earlierError);
        referralSettled = false;
      } else if (invite && earlier.length === 0) {
        const { error: referralError } = await supabase.from("referrals").insert({
          referrer_session_hash: invite.referrer_session_hash,
          referrer_user_id: invite.referrer_user_id,
          referral_code: referredBy,
          referred_session_hash: visitor,
          total_assets: roundedAssets,
          zakat_due: roundedZakat,
          converted_at: new Date().toISOString(),
        });

        if (referralError) {
          console.error("Error inserting referral:", referralError);
          referralSettled = false;
        } else {
          const { error: aggregateError } = await supabase.rpc("increment_referral_aggregate", {
            p_referral_code: referredBy,
            p_referrer_session_hash: invite.referrer_session_hash,
            p_referrer_user_id: invite.referrer_user_id,
            p_assets: roundedAssets,
            p_zakat: roundedZakat,
          });
          if (aggregateError) console.error("Error updating referral aggregate:", aggregateError);
        }
      }
    }

    console.log("Successfully tracked calculation");
    return new Response(
      JSON.stringify({ success: true, referralSettled }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error tracking calculation:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});