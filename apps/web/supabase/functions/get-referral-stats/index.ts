import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCorsHeaders } from "../_shared/domainConfig.ts";
import { findInviteCodes, getUserId } from "../_shared/invites.ts";

// Privacy threshold: minimum number of people before showing financial stats
// This prevents deanonymization of individual users' financial data
const PRIVACY_THRESHOLD = 5;

serve(async (req) => {
  const headers = { ...getCorsHeaders(req.headers.get("origin")), "Content-Type": "application/json" };
  const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });

  // Handle CORS preflight requests
  if (req.method === "OPTIONS") return new Response(null, { headers });

  try {
    const { sessionHash } = await req.json();
    if (typeof sessionHash !== "string" || sessionHash.length !== 64) return answer({ error: "Invalid session hash" }, 400);

    // The service role bypasses RLS, so only look up invites that belong to the sender
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const codes = await findInviteCodes(supabase, await getUserId(supabase, req), sessionHash);

    const { data, error } = await supabase.rpc("get_invite_totals", { p_codes: codes });
    if (error) throw new Error(`Could not read referral totals: ${error.message}`);
    const totals = data[0];
    const thresholdMet = totals.people >= PRIVACY_THRESHOLD;

    // Below the threshold the amounts can belong to one person, so they stay out of the logs too
    console.log("Fetched referral stats:", { totalReferrals: totals.people, thresholdMet });

    return answer({
      referralCode: codes[0] ?? null,
      totalReferrals: totals.people,
      // The amounts cover this many people. They are added in groups of 5.
      peopleInTotals: thresholdMet ? totals.people_in_totals : 0,
      totalZakatCalculated: thresholdMet ? totals.total_zakat : null,
      totalAssetsCalculated: thresholdMet ? totals.total_assets : null,
      thresholdMet,
    });
  } catch (error) {
    console.error("Error in get-referral-stats:", error);
    return answer({ error: "Internal server error" }, 500);
  }
});
