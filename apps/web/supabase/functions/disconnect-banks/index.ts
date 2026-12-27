/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
/**
 * Ends all of the signed-in person's bank connections, and deletes them with their accounts and holdings.
 * "Delete All Data" calls it. The browser can't do this, because only the server can read the tokens.
 */
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { getCorsHeaders } from "../_shared/cors.ts";
import { decryptToken, endConnection } from "../_shared/plaidTokens.ts";
import { countLater } from "../_shared/usageCounts.ts";

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req.headers.get("origin"));
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const answer = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  try {
    const token = req.headers.get("Authorization")?.match(/^Bearer (.+)$/)?.[1];
    if (!token) return answer({ error: "Unauthorized" }, 401);
    const url = Deno.env.get("SUPABASE_URL")!;
    const { data: { user }, error: authError } = await createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!).auth.getUser(token);
    if (authError || !user) return answer({ error: "Unauthorized" }, 401);

    const db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: items, error } = await db.from("plaid_items").select("id, access_token").eq("user_id", user.id);
    if (error) throw new Error(error.message);
    const masterKey = Deno.env.get("PLAID_ENCRYPTION_KEY");
    if (items?.length && !(masterKey && Deno.env.get("PLAID_CLIENT_ID") && Deno.env.get("PLAID_SECRET"))) throw new Error("Plaid is not configured");

    let failed = 0;
    for (const item of items ?? []) {
      // Without its token, a connection that is still open could never be ended. Keep it for another try,
      // also when the token can't be decrypted, because the server may have the wrong key for now.
      const ended = await decryptToken(item.access_token, masterKey!).then(endConnection).catch(() => false);
      const deleted = ended && !(await db.from("plaid_items").delete().eq("id", item.id)).error;
      if (!deleted) failed++;
    }
    const count = (result: "ended" | "failed", connections: number, errors = 0) => {
      if (connections > 0) countLater(() => db, { surface: "web", metric_name: "bank_disconnect", dim_1: result, count: connections, error_count: errors });
    };
    count("ended", (items?.length ?? 0) - failed);
    count("failed", failed, failed);
    if (failed > 0) {
      console.error(`[disconnect-banks] ${failed} of ${items?.length} connections could not be ended`);
      return answer({ error: "Some bank connections could not be ended. Please try again." }, 502);
    }
    return answer({ success: true });
  } catch (error) {
    console.error("[disconnect-banks]", error instanceof Error ? error.message : "unknown error");
    return answer({ error: "Your bank connections could not be ended. Please try again." }, 500);
  }
});
