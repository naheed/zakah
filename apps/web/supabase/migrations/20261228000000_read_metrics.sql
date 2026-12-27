-- Lets the metrics page, agents and the daily check read the views in "analytics", through the Edge Function "metrics".
-- Tools outside Lovable Cloud can't connect to this database. See docs/METRICS_PLAN.md.

CREATE OR REPLACE VIEW analytics.v_health AS
  WITH recent AS (
    SELECT * FROM analytics.daily_counters WHERE event_date >= (now() AT TIME ZONE 'UTC')::date - 1
  ), counted AS (
    SELECT
      coalesce(sum(count) FILTER (WHERE metric_name = 'tool_call'), 0) AS calls,
      coalesce(sum(error_count) FILTER (WHERE metric_name = 'tool_call'), 0) AS failed_calls,
      coalesce(sum(count) FILTER (WHERE metric_name = 'tool_signal' AND dim_1 = 'fallback_prices'), 0) AS fallbacks,
      coalesce(sum(count) FILTER (WHERE metric_name = 'document_read'), 0) AS documents,
      coalesce(sum(error_count) FILTER (WHERE metric_name = 'document_read'), 0) AS failed_documents,
      coalesce(sum(count) FILTER (WHERE metric_name = 'report_link'), 0) AS links,
      coalesce(sum(error_count) FILTER (WHERE metric_name = 'report_link'), 0) AS failed_links
    FROM recent
  )
  SELECT 'old_prices' AS problem, coalesce((SELECT max(days_stale) > 1 FROM analytics.v_nisab_freshness WHERE currency = 'USD'), true) AS is_now FROM counted
  UNION ALL SELECT 'fallback_prices', fallbacks > 0 FROM counted
  UNION ALL SELECT 'chat_errors', calls >= 40 AND failed_calls > calls * 0.25 FROM counted
  UNION ALL SELECT 'unread_documents', documents >= 25 AND failed_documents > documents * 0.08 FROM counted
  UNION ALL SELECT 'report_link_errors', failed_links >= 3 AND failed_links > links * 0.05 FROM counted;
COMMENT ON VIEW analytics.v_health IS 'Problems that need someone today, from today and yesterday. A rate counts only from a minimum number on, so that one failure on a quiet day is not a problem.';
GRANT SELECT ON analytics.v_health TO analytics_reader;

-- Reads the views and nothing else, so no caller can send SQL. A view with a day or a month starts at p_since.
CREATE OR REPLACE FUNCTION public.read_metrics(p_since date)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  answer jsonb := '{}';
  view_name text;
  date_column text;
  found_rows jsonb;
BEGIN
  FOR view_name, date_column IN
    SELECT v.viewname, (
      SELECT a.attname FROM pg_catalog.pg_attribute a
      WHERE a.attrelid = pg_catalog.format('analytics.%I', v.viewname)::regclass AND a.attname IN ('event_date', 'month'))
    FROM pg_catalog.pg_views v WHERE v.schemaname = 'analytics' ORDER BY 1
  LOOP
    EXECUTE pg_catalog.format('SELECT coalesce(jsonb_agg(to_jsonb(r)), ''[]'') FROM (SELECT * FROM analytics.%I %s ORDER BY 1, 2) r', view_name,
      CASE date_column
        WHEN 'event_date' THEN pg_catalog.format('WHERE event_date >= %L', p_since)
        WHEN 'month' THEN pg_catalog.format('WHERE month >= date_trunc(''month'', %L::date)', p_since)
        ELSE '' END) INTO found_rows;
    answer := answer || pg_catalog.jsonb_build_object(view_name, found_rows);
  END LOOP;
  RETURN answer;
END;
$$;
REVOKE ALL ON FUNCTION public.read_metrics(date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.read_metrics(date) TO service_role;
