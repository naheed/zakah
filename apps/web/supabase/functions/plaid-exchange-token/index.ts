/**
 * Plaid Exchange Token Edge Function
 * 
 * Exchanges a public_token from Plaid Link for an access_token,
 * stores the item in the database, and fetches initial holdings.
 * Uses direct HTTP calls to Plaid API (no npm SDK needed).
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { getCorsHeaders } from "../_shared/cors.ts";
import { endConnection } from "../_shared/plaidTokens.ts";
import { countLater } from "../_shared/usageCounts.ts";

// --- Encryption Helper (AES-GCM) ---
// Securely encrypts token using a derived key from a random salt + Master Key
async function encryptToken(text: string, masterKey: string): Promise<string> {
    const enc = new TextEncoder();

    // 1. Generate a random salt (16 bytes)
    const salt = crypto.getRandomValues(new Uint8Array(16));

    // 2. Import Master Key
    const keyMaterial = await crypto.subtle.importKey(
        "raw",
        enc.encode(masterKey),
        { name: "PBKDF2" },
        false,
        ["deriveKey"]
    );

    // 3. Derive Encryption Key (AES-256) using key + salt
    const key = await crypto.subtle.deriveKey(
        {
            name: "PBKDF2",
            salt: salt,
            iterations: 100000,
            hash: "SHA-256"
        },
        keyMaterial,
        { name: "AES-GCM", length: 256 },
        false,
        ["encrypt"]
    );

    // 4. Encrypt
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv: iv },
        key,
        enc.encode(text)
    );

    // 5. Pack: [Salt (16)] + [IV (12)] + [Ciphertext]
    const combined = new Uint8Array(salt.length + iv.length + encrypted.byteLength);
    combined.set(salt);
    combined.set(iv, salt.length);
    combined.set(new Uint8Array(encrypted), salt.length + iv.length);

    return btoa(String.fromCharCode(...combined));
}


// Plaid API base URLs by environment
const PLAID_URLS: Record<string, string> = {
    sandbox: "https://sandbox.plaid.com",
    development: "https://development.plaid.com",
    production: "https://production.plaid.com",
};

interface PlaidAccount {
    account_id: string;
    name: string;
    official_name: string | null;
    type: string;
    subtype: string | null;
    mask: string | null;
    balances: {
        current: number | null;
        available: number | null;
        iso_currency_code: string | null;
    };
}

interface PlaidSecurity {
    security_id: string;
    name: string | null;
    ticker_symbol: string | null;
    type: string | null;
}

interface PlaidHolding {
    account_id: string;
    security_id: string;
    quantity: number;
    cost_basis: number | null;
    institution_price: number;
    institution_value: number;
    iso_currency_code: string | null;
    institution_price_as_of: string | null;
}

async function plaidRequest(baseUrl: string, endpoint: string, body: Record<string, unknown>) {
    const response = await fetch(`${baseUrl}${endpoint}`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error_message || `Plaid API error: ${endpoint}`);
    }

    return data;
}

serve(async (req) => {
    // Validate origin and generate CORS headers (no wildcard *)
    const origin = req.headers.get("origin");
    const corsHeaders = getCorsHeaders(origin);

    if (req.method === "OPTIONS") {
        return new Response(null, { headers: corsHeaders });
    }

    /** Set once a bank is connected. Ends the connection, unless an older version of the website needs it. */
    let disconnect = async () => false;
    /** Set once we know who is asking. Counts only how it went. */
    let count = (_result: "linked" | "failed" | "left_open") => {};

    try {
        // Get auth header (do NOT log header values)
        const authHeader = req.headers.get("Authorization");

        if (!authHeader?.startsWith("Bearer ")) {
            console.error("Missing or invalid authorization header");
            return new Response(
                JSON.stringify({ error: "Unauthorized - Please sign in to connect your bank" }),
                { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
        }

        const { public_token, read_once } = await req.json();
        if (!public_token) {
            throw new Error("Missing public_token");
        }

        // Get auth user
        const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
        const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
        const supabase = createClient(supabaseUrl, supabaseServiceKey);

        // Verify user from JWT passed in Authorization header
        const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
        if (!anonKey) {
            console.error("Missing SUPABASE_ANON_KEY secret");
            return new Response(
                JSON.stringify({ error: "Server misconfigured" }),
                { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
        }

        const token = authHeader.replace("Bearer ", "");
        const supabaseAuth = createClient(supabaseUrl, anonKey);
        const { data: { user }, error: authError } = await supabaseAuth.auth.getUser(token);

        if (authError || !user) {
            console.error("[plaid-exchange-token] Auth verification failed");
            return new Response(
                JSON.stringify({ error: "Unauthorized - Please sign in to connect your bank" }),
                { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
        }

        count = (result) => countLater(() => supabase, {
            surface: "web", metric_name: "bank_link", dim_1: result, error_count: result === "linked" ? 0 : 1,
        });

        // Get Plaid credentials
        const plaidClientId = Deno.env.get("PLAID_CLIENT_ID");
        const plaidSecret = Deno.env.get("PLAID_SECRET");
        const plaidEnv = Deno.env.get("PLAID_ENV") || "sandbox";

        if (!plaidClientId || !plaidSecret) {
            throw new Error("Plaid credentials not configured");
        }

        const plaidBaseUrl = PLAID_URLS[plaidEnv] || PLAID_URLS.sandbox;
        const plaidAuth = { client_id: plaidClientId, secret: plaidSecret };

        // Exchange public token for access token

        // Exchange public token for access token
        const exchangeData = await plaidRequest(plaidBaseUrl, "/item/public_token/exchange", {
            ...plaidAuth,
            public_token,
        });

        const accessToken = exchangeData.access_token;
        const itemId = exchangeData.item_id;

        // Plaid bills for a connection for as long as it is open, and a balance is needed once a year.
        // If it can't be ended, the token stays stored, so that "Delete All Data" can end it later.
        disconnect = async () => {
            if (!read_once) return false;
            const end = () => endConnection(accessToken).catch(() => false);
            const ended = await end() || await end();
            const deleted = ended && !(await supabase.from("plaid_items").delete().eq("item_id", itemId)).error;
            if (!deleted) {
                console.error("[plaid-exchange-token] A connection could not be ended");
                count("left_open");
            }
            return deleted;
        };

        // Store the encrypted access token and item

        // Store Plaid item in database. The browser adds the bank's name, encrypted with the user's key.
        const { data: plaidItem, error: itemError } = await supabase
            .from("plaid_items")
            .insert({
                user_id: user.id,
                access_token: await encryptToken(accessToken, Deno.env.get("PLAID_ENCRYPTION_KEY")!),
                item_id: itemId,
                status: "ACTIVE",
            })
            .select()
            .single();

        if (itemError) {
            throw new Error(`Failed to store Plaid item: ${itemError.message}`);
        }

        // Fetch accounts from Plaid. Do NOT insert into plaid_accounts/plaid_holdings here;
        // client will encrypt with user keys and insert (see docs/PLAID_USER_KEY_ENCRYPTION.md).
        const accountsData = await plaidRequest(plaidBaseUrl, "/accounts/get", {
            ...plaidAuth,
            access_token: accessToken,
        });

        const accounts = (accountsData.accounts as PlaidAccount[]).map((account) => ({
            account_id: account.account_id,
            name: account.name,
            official_name: account.official_name,
            type: account.type,
            subtype: account.subtype,
            mask: account.mask,
            balance_current: account.balances?.current ?? null,
            balance_available: account.balances?.available ?? null,
            balance_iso_currency_code: account.balances?.iso_currency_code || "USD",
            is_active_trader: false,
        }));

        // Fetch investment holdings if available; return to client for encrypted persist
        let holdings: Array<{
            account_id: string;
            security_id: string;
            name: string | null;
            ticker_symbol: string | null;
            security_type: string | null;
            quantity: number;
            cost_basis: number | null;
            institution_price: number;
            institution_value: number;
            iso_currency_code: string | null;
            institution_price_as_of: string | null;
        }> = [];
        try {
            const holdingsData = await plaidRequest(plaidBaseUrl, "/investments/holdings/get", {
                ...plaidAuth,
                access_token: accessToken,
            });

            const securities = new Map<string, PlaidSecurity>(
                (holdingsData.securities as PlaidSecurity[]).map((s) => [s.security_id, s])
            );

            holdings = (holdingsData.holdings as PlaidHolding[]).map((holding) => {
                const security = securities.get(holding.security_id);
                return {
                    account_id: holding.account_id,
                    security_id: holding.security_id,
                    name: security?.name ?? null,
                    ticker_symbol: security?.ticker_symbol ?? null,
                    security_type: security?.type ?? null,
                    quantity: holding.quantity,
                    cost_basis: holding.cost_basis,
                    institution_price: holding.institution_price,
                    institution_value: holding.institution_value,
                    iso_currency_code: holding.iso_currency_code ?? null,
                    institution_price_as_of: holding.institution_price_as_of ?? null,
                };
            });
        } catch (holdingsError) {
            const errorMsg = holdingsError instanceof Error ? holdingsError.message : "Unknown error";
            console.log("[plaid-exchange-token] No investment holdings available:", errorMsg);
        }

        const disconnected = await disconnect();
        count("linked");

        return new Response(
            JSON.stringify({
                success: true,
                disconnected,
                item_id: plaidItem.id,
                plaid_item_id: plaidItem.id,
                item_id_plaid: itemId,
                accounts_count: accounts.length,
                accounts,
                holdings,
            }),
            {
                headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
        );
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Unknown error";
        console.error("Error exchanging Plaid token:", errorMessage);
        count("failed");
        await disconnect();
        return new Response(
            JSON.stringify({ error: errorMessage }),
            {
                status: 400,
                headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
        );
    }
});
