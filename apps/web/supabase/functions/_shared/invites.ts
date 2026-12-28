import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

/** The account that sent the request. The body can't be trusted for this. Null for a visitor, whose token is the public key. */
export async function getUserId(supabase: SupabaseClient, req: Request): Promise<string | null> {
  const token = req.headers.get("authorization")?.replace(/^Bearer /i, "");
  if (!token) return null;
  const { data } = await supabase.auth.getUser(token);
  return data.user?.id ?? null;
}

/**
 * The invite codes of an account, or of a visitor's browser, oldest first.
 * An invite that belongs to an account is never found through the browser, which other people may use.
 */
export async function findInviteCodes(supabase: SupabaseClient, userId: string | null, sessionHash: string): Promise<string[]> {
  const invites = supabase.from("referral_aggregates").select("referral_code");
  const { data, error } = await (userId
    ? invites.eq("referrer_user_id", userId)
    : invites.eq("referrer_session_hash", sessionHash).is("referrer_user_id", null)
  ).order("created_at");
  if (error) throw new Error(`Could not read invites: ${error.message}`);
  return data.map((invite: { referral_code: string }) => invite.referral_code);
}
