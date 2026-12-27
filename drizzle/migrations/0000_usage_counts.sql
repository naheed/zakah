-- Counts of how ZakatFlow is used, and views that answer product questions from them.
-- What each view means, and what it leaves out on purpose: docs/analytics/METRIC_DICTIONARY.md.
--
-- Rules that this file enforces:
--   1. A counter is a number per day. It holds no person, session, amount or time of day.
--   2. A label is a short code. Text, an email address or a number doesn't fit.
--   3. A method can reveal religious belief, so it is counted per month and never stored beside an estimate.
--   4. analytics_reader reads the views and nothing else.

CREATE SCHEMA IF NOT EXISTS analytics;
REVOKE ALL ON SCHEMA analytics FROM PUBLIC;

CREATE TABLE IF NOT EXISTS analytics.daily_counters (
  event_date DATE NOT NULL,
  surface TEXT NOT NULL CHECK (surface ~ '^[a-z][a-z_]{0,19}$'),
  metric_name TEXT NOT NULL CHECK (metric_name ~ '^[a-z][a-z_]{0,39}$'),
  dim_1 TEXT NOT NULL DEFAULT '' CHECK (dim_1 ~ '^([a-z][a-z0-9_]{0,39})?$'),
  dim_2 TEXT NOT NULL DEFAULT '' CHECK (dim_2 ~ '^([a-z][a-z0-9_]{0,39})?$'),
  count BIGINT NOT NULL DEFAULT 0 CHECK (count >= 0),
  error_count BIGINT NOT NULL DEFAULT 0 CHECK (error_count >= 0),
  total_ms BIGINT NOT NULL DEFAULT 0 CHECK (total_ms >= 0),
  PRIMARY KEY (event_date, metric_name, surface, dim_1, dim_2),
  -- On a quiet day, a daily count would show which method goes with the one usage record of that day
  CONSTRAINT estimate_choices_are_monthly CHECK (metric_name NOT LIKE 'estimate\_%' OR extract(day FROM event_date) = 1)
);
ALTER TABLE analytics.daily_counters ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE analytics.daily_counters IS 'Totals per day. There is no updated_at on purpose: it would connect a count to the usage record made at the same moment.';

GRANT USAGE ON SCHEMA analytics TO service_role;
GRANT SELECT, INSERT, UPDATE ON analytics.daily_counters TO service_role;

-- Adds a list of counts in one step. It is in `public` because the functions can only call what the API exposes.
CREATE OR REPLACE FUNCTION public.increment_counters(p_counts jsonb)
RETURNS void
LANGUAGE sql SET search_path TO ''
AS $$
  INSERT INTO analytics.daily_counters AS c (event_date, surface, metric_name, dim_1, dim_2, count, error_count, total_ms)
  SELECT event_date, surface, metric_name, coalesce(dim_1, ''), coalesce(dim_2, ''),
         sum(coalesce(count, 1)), sum(coalesce(error_count, 0)), sum(coalesce(total_ms, 0))
  FROM jsonb_to_recordset(p_counts) AS added (
    event_date date, surface text, metric_name text, dim_1 text, dim_2 text, count bigint, error_count bigint, total_ms bigint)
  GROUP BY 1, 2, 3, 4, 5
  ORDER BY 1, 2, 3, 4, 5 -- Always the same order, so that two requests can't block each other
  ON CONFLICT (event_date, metric_name, surface, dim_1, dim_2) DO UPDATE SET
    count = c.count + excluded.count,
    error_count = c.error_count + excluded.error_count,
    total_ms = c.total_ms + excluded.total_ms;
$$;
REVOKE EXECUTE ON FUNCTION public.increment_counters(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_counters(jsonb) TO service_role;

-- Everyone could call these two, also from a browser, and change the totals. Only the server functions need them.
REVOKE EXECUTE ON FUNCTION public.increment_usage_aggregate(text, text, numeric, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_usage_aggregate(text, text, numeric, numeric) TO service_role;
REVOKE EXECUTE ON FUNCTION public.increment_referral_aggregate(text, text, uuid, numeric, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_referral_aggregate(text, text, uuid, numeric, numeric) TO service_role;

-- The views run with the rights of their owner, so a reader needs none on the tables behind them.
-- Everything that comes from accounts, and every choice about an estimate, is in steps of 5, like the counts of invites.
-- A change in such a number then never shows what one person did.

CREATE OR REPLACE VIEW analytics.v_daily_calculations_by_surface AS
  SELECT event_date, source AS surface, count(*) AS estimates
  FROM public.zakat_anonymous_events
  GROUP BY 1, 2;
COMMENT ON VIEW analytics.v_daily_calculations_by_surface IS 'Estimates per day, by where they were made: web, chatgpt, claude or mcp. One per browser session or conversation and day.';

CREATE OR REPLACE VIEW analytics.v_monthly_north_star AS
  SELECT date_trunc('month', event_date)::date AS month, source AS surface,
         count(*) AS estimates,
         CASE WHEN count(*) >= 5 THEN count(*) FILTER (WHERE zakat_due > 0) END AS estimates_with_zakat_due,
         CASE WHEN count(*) >= 5 THEN sum(zakat_due) END AS zakat_due_usd
  FROM public.zakat_anonymous_events
  GROUP BY 1, 2;
COMMENT ON VIEW analytics.v_monthly_north_star IS 'The North Star: completed estimates per month. Zakat is a sum of amounts rounded to $100, in US dollars, and empty below 5 estimates.';

CREATE OR REPLACE VIEW analytics.v_monthly_estimate_choices AS
  SELECT event_date AS month, surface, substr(metric_name, length('estimate_') + 1) AS choice, dim_1 AS value, count / 5 * 5 AS estimates_at_least
  FROM analytics.daily_counters
  WHERE metric_name LIKE 'estimate\_%' AND count >= 5;
COMMENT ON VIEW analytics.v_monthly_estimate_choices IS 'Estimates per month by method, by country, and by whether wealth reached the nisab, each counted apart from the others. In steps of 5. Fewer than 5 are left out.';

CREATE OR REPLACE VIEW analytics.v_daily_usage AS
  SELECT event_date, surface, metric_name, dim_1, dim_2, count, error_count,
         CASE WHEN total_ms > 0 THEN round(total_ms::numeric / nullif(count, 0)) END AS average_ms
  FROM analytics.daily_counters
  WHERE metric_name NOT LIKE 'estimate\_%';
COMMENT ON VIEW analytics.v_daily_usage IS 'Chat tool calls, statements read, report links and bank connections per day. The metric dictionary lists every metric_name and its labels.';

CREATE OR REPLACE VIEW analytics.v_encrypted_report_links_daily AS
  SELECT event_date, dim_1 AS action, dim_2 AS status, sum(count)::bigint AS requests
  FROM analytics.daily_counters
  WHERE metric_name = 'report_link'
  GROUP BY 1, 2, 3;
COMMENT ON VIEW analytics.v_encrypted_report_links_daily IS 'How often report links from chat were opened or turned off. It can''t say which link, or who opened it.';

CREATE OR REPLACE VIEW analytics.v_storage_and_encryption_modes AS
  SELECT coalesce(persistence_mode, 'not_chosen') AS storage_mode, count(*) / 5 * 5 AS accounts_at_least
  FROM public.user_profiles
  GROUP BY 1
  HAVING count(*) >= 5;
COMMENT ON VIEW analytics.v_storage_and_encryption_modes IS 'Who holds the key, by account: managed (we do), sovereign (only the person) or local (this device). In steps of 5.';

CREATE OR REPLACE VIEW analytics.v_monthly_feature_adoption AS
  SELECT date_trunc('month', used.created_at)::date AS month, used.feature,
         count(*) / 5 * 5 AS records_at_least, count(DISTINCT used.user_id) / 5 * 5 AS accounts_at_least
  FROM (
    SELECT 'reports_saved' AS feature, user_id, created_at FROM public.zakat_calculations
    UNION ALL SELECT 'donations_logged', user_id, created_at FROM public.donations
    UNION ALL SELECT 'reports_shared', owner_id, created_at FROM public.zakat_calculation_shares
    UNION ALL SELECT 'zakat_date_set', user_id, created_at FROM public.hawl_settings
  ) AS used
  GROUP BY 1, 2
  HAVING count(DISTINCT used.user_id) >= 5;
COMMENT ON VIEW analytics.v_monthly_feature_adoption IS 'Accounts that used a feature in a month, from records that still exist. In steps of 5. Fewer than 5 accounts are left out.';

CREATE OR REPLACE VIEW analytics.v_annual_hawl_retention AS
  WITH years AS (
    SELECT DISTINCT user_id, extract(year FROM created_at)::integer AS year FROM public.zakat_calculations
  )
  SELECT years.year, count(*) / 5 * 5 AS accounts_at_least, count(before.user_id) / 5 * 5 AS returning_at_least
  FROM years LEFT JOIN years AS before ON before.user_id = years.user_id AND before.year = years.year - 1
  GROUP BY 1
  HAVING count(*) >= 5;
COMMENT ON VIEW analytics.v_annual_hawl_retention IS 'Accounts that saved a report in a year, and how many of them also saved one the year before. In steps of 5. People without an account, and reports kept on a device, are not in it.';

CREATE OR REPLACE VIEW analytics.v_monthly_invites AS
  SELECT date_trunc('month', first_used)::date AS month, count(*) / 5 * 5 AS people_at_least
  FROM (SELECT min(created_at) AS first_used FROM public.referrals GROUP BY referred_session_hash) AS people
  GROUP BY 1
  HAVING count(*) >= 5;
COMMENT ON VIEW analytics.v_monthly_invites IS 'People who calculated after opening an invite, each counted once, in the month of their first estimate. In steps of 5.';

CREATE OR REPLACE VIEW analytics.v_nisab_freshness AS
  SELECT currency, max(date) AS latest_date, (now() AT TIME ZONE 'UTC')::date - max(date) AS days_stale
  FROM public.nisab_values
  GROUP BY 1;
COMMENT ON VIEW analytics.v_nisab_freshness IS 'The day of the newest gold and silver prices, and how many days ago that was.';

-- For dashboards and agents. It can't sign in until someone gives it a password (see the metric dictionary).
DO $$ BEGIN
  CREATE ROLE analytics_reader NOLOGIN;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
ALTER ROLE analytics_reader SET default_transaction_read_only = on;
ALTER ROLE analytics_reader SET statement_timeout = '10s';
GRANT USAGE ON SCHEMA analytics TO analytics_reader;
GRANT SELECT ON
  analytics.v_daily_calculations_by_surface, analytics.v_monthly_north_star, analytics.v_monthly_estimate_choices,
  analytics.v_daily_usage, analytics.v_encrypted_report_links_daily, analytics.v_storage_and_encryption_modes,
  analytics.v_monthly_feature_adoption, analytics.v_annual_hawl_retention, analytics.v_monthly_invites,
  analytics.v_nisab_freshness
TO analytics_reader;
