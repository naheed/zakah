import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";
import { decryptToken, endConnection } from "../_shared/plaidTokens.ts";

const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req: Request) => {
    // Handle CORS preflight requests
    if (req.method === "OPTIONS") {
        return new Response("ok", { headers: corsHeaders });
    }

    try {
        const supabaseClient = createClient(
            Deno.env.get("SUPABASE_URL") ?? "",
            Deno.env.get("SUPABASE_ANON_KEY") ?? "",
            {
                global: {
                    headers: { Authorization: req.headers.get("Authorization")! },
                },
            }
        );

        // 1. Get the user from the authorization header
        // We trust this because the Auth header is verified by Supabase Edge Runtime
        const {
            data: { user },
            error: userError,
        } = await supabaseClient.auth.getUser();

        if (userError || !user) {
            console.error("User validation failed:", userError);
            return new Response(JSON.stringify({ error: "Unauthorized" }), {
                status: 401,
                headers: { ...corsHeaders, "Content-Type": "application/json" },
            });
        }

        console.log(`Request to delete account for user: ${user.id}`);

        // 2. Initialize Admin Client to perform deletion
        const supabaseAdmin = createClient(
            Deno.env.get("SUPABASE_URL") ?? "",
            Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
        );

        // 2a. Revoke Plaid Tokens (Compliance)
        // Access tokens should be encrypted in a real prod env, here we simply retrieve them.
        // In the next step, we will verify if encryption is active and decrypt if necessary.
        // For now, let's fetch items and attempt revocation.

        const plaidClientId = Deno.env.get("PLAID_CLIENT_ID");
        const plaidSecret = Deno.env.get("PLAID_SECRET");

        if (plaidClientId && plaidSecret) {
            console.log("Plaid credentials found. Checking for connected items...");
            const { data: plaidItems } = await supabaseAdmin
                .from("plaid_items")
                .select("access_token")
                .eq("user_id", user.id);

            if (plaidItems && plaidItems.length > 0) {
                console.log(`Found ${plaidItems.length} Plaid items to revoke.`);

                for (const item of plaidItems) {
                    try {
                        const token = await decryptToken(item.access_token, Deno.env.get("PLAID_ENCRYPTION_KEY")!);
                        if (!await endConnection(token)) console.error("Plaid did not end a connection (continuing deletion)");
                    } catch (err) {
                        console.error("Failed to revoke Plaid token (continuing deletion):", err);
                    }
                }
            }
        }

        // 3. Delete every row that belongs to the user (admin client bypasses RLS).
        // Name each table here: not every user table is removed together with the auth user.
        console.log("Cleaning up user data...");

        // If a step fails, stop before the login is deleted, so that the user can try again.
        async function run(step: string, query: PromiseLike<{ error: { message: string } | null }>) {
            const { error } = await query;
            if (error) throw new Error(`Could not ${step}: ${error.message}`);
        }

        // Cascades to plaid_accounts and plaid_holdings
        await run("delete plaid_items", supabaseAdmin.from("plaid_items").delete().eq("user_id", user.id));
        await run("delete classification_feedback", supabaseAdmin.from("classification_feedback").delete().eq("user_id", user.id));
        // Cascades to asset_accounts, asset_snapshots and asset_line_items
        await run("delete portfolios", supabaseAdmin.from("portfolios").delete().eq("user_id", user.id));

        // Donation tracker
        await run("delete donations", supabaseAdmin.from("donations").delete().eq("user_id", user.id));
        await run("delete zakat_years", supabaseAdmin.from("zakat_years").delete().eq("user_id", user.id));
        await run("delete hawl_settings", supabaseAdmin.from("hawl_settings").delete().eq("user_id", user.id));

        // Shares that the user made, and shares that others made with the user, which hold the user's email
        await run("delete shares", supabaseAdmin.from("zakat_calculation_shares").delete().eq("owner_id", user.id));
        await run("delete received shares", supabaseAdmin.from("zakat_calculation_shares").delete().eq("shared_with_user_id", user.id));
        // The id is empty when the report was shared after the user signed up
        if (user.email) await run("delete received shares", supabaseAdmin.from("zakat_calculation_shares").delete().eq("shared_with_email", user.email.toLowerCase()));
        await run("delete zakat_calculations", supabaseAdmin.from("zakat_calculations").delete().eq("user_id", user.id));

        // Anonymized usage records and referral counts stay. Remove what could lead from them to the user:
        // the user id, the invite code, which the user has shared under their own name, and the browser
        // session, which would hand the old counts to the next account made in the same tab.
        const { data: invites, error: invitesError } = await supabaseAdmin
            .from("referral_aggregates").select("referral_code, referrer_session_hash").eq("referrer_user_id", user.id);
        if (invitesError) throw new Error(`Could not read referral_aggregates: ${invitesError.message}`);
        for (const { referral_code: code, referrer_session_hash: session } of invites ?? []) {
            const newSession = `deleted-${crypto.randomUUID()}`;
            const anonymous = { referral_code: crypto.randomUUID(), referrer_session_hash: newSession, referrer_user_id: null };
            // Indirect referrals are counted by following the session from one invite to the next
            await run("unlink referred session", supabaseAdmin.from("referrals").update({ referred_session_hash: newSession }).eq("referred_session_hash", session));
            await run("unlink referrals", supabaseAdmin.from("referrals").update(anonymous).eq("referral_code", code));
            await run("unlink referral_aggregates", supabaseAdmin.from("referral_aggregates").update(anonymous).eq("referral_code", code));
        }
        await run("unlink referrer", supabaseAdmin.from("referrals").update({ referrer_user_id: null }).eq("referrer_user_id", user.id));
        await run("unlink referred user", supabaseAdmin.from("referrals").update({ referred_user_id: null }).eq("referred_user_id", user.id));

        await run("delete user_profiles", supabaseAdmin.from("user_profiles").delete().eq("id", user.id));
        await run("delete profiles", supabaseAdmin.from("profiles").delete().eq("user_id", user.id));

        // 4. Delete the user from Auth
        const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(
            user.id
        );

        if (deleteError) {
            console.error("Error deleting user:", deleteError);
            throw deleteError;
        }

        console.log(`Successfully deleted user ${user.id}`);

        return new Response(
            JSON.stringify({ success: true, message: "Account deleted successfully" }),
            {
                headers: { ...corsHeaders, "Content-Type": "application/json" },
                status: 200,
            }
        );
    } catch (error) {
        console.error("Unexpected error:", error);
        return new Response(
            JSON.stringify({ error: error instanceof Error ? error.message : "Internal Server Error" }),
            {
                headers: { ...corsHeaders, "Content-Type": "application/json" },
                status: 500,
            }
        );
    }
});
