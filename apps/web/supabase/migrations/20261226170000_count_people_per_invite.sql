-- An invite link counts people, each of them once, and only those who used the link itself.
DROP FUNCTION IF EXISTS public.get_recursive_referral_stats(text, text);

CREATE OR REPLACE FUNCTION public.get_invite_totals(p_codes text[])
RETURNS TABLE (people bigint, people_in_totals bigint, total_zakat numeric, total_assets numeric)
LANGUAGE sql STABLE SET search_path TO ''
AS $$
  WITH people AS (
    -- A person's first calculation. Later ones must not change the totals.
    SELECT DISTINCT ON (referred_session_hash) referred_session_hash, zakat_due, total_assets, created_at
    FROM public.referrals
    WHERE referral_code = ANY (p_codes)
    ORDER BY referred_session_hash, created_at, id
  ), numbered AS (
    SELECT *, row_number() OVER (ORDER BY created_at, referred_session_hash) AS n, count(*) OVER () AS everyone
    FROM people
  )
  -- Amounts grow by 5 people at a time, so that no change in them shows what one person calculated.
  SELECT count(*),
         count(*) FILTER (WHERE n.n <= n.everyone / 5 * 5),
         coalesce(sum(n.zakat_due) FILTER (WHERE n.n <= n.everyone / 5 * 5), 0),
         coalesce(sum(n.total_assets) FILTER (WHERE n.n <= n.everyone / 5 * 5), 0)
  FROM numbered AS n;
$$;
REVOKE EXECUTE ON FUNCTION public.get_invite_totals(text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_invite_totals(text[]) TO service_role;

-- Invites made while signed in held the same browser code as the usage record of that calculation.
-- A new random code removes the connection between the account and the record.
WITH renewed AS (
  UPDATE public.referral_aggregates
  SET referrer_session_hash = 'account-' || gen_random_uuid()
  WHERE referrer_user_id IS NOT NULL AND referrer_session_hash NOT LIKE 'account-%'
  RETURNING referral_code, referrer_session_hash
)
UPDATE public.referrals r
SET referrer_session_hash = renewed.referrer_session_hash
FROM renewed
WHERE r.referral_code = renewed.referral_code;
