-- How many documents were read, so that every instance of parse-financial-document shares the same limits.
-- `reader` is a one-way code that changes every hour, or 'everyone' for the whole day. No address is stored.
CREATE TABLE IF NOT EXISTS public.document_reads (
  since TIMESTAMPTZ NOT NULL,
  reader TEXT NOT NULL,
  reads INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (since, reader)
);
ALTER TABLE public.document_reads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.document_reads FROM anon, authenticated;
GRANT ALL ON public.document_reads TO service_role;

-- Counts one more document. Returns 'ok', or whose limit is reached: 'reader' or 'everyone'.
CREATE OR REPLACE FUNCTION public.count_document_read(p_reader text, p_reader_limit integer, p_daily_limit integer)
RETURNS text
LANGUAGE plpgsql SET search_path TO ''
AS $$
DECLARE
  today TIMESTAMPTZ := date_trunc('day', now(), 'UTC');
BEGIN
  DELETE FROM public.document_reads WHERE since < today;

  -- Without a limit left, the update matches no row
  INSERT INTO public.document_reads AS r (since, reader) VALUES (date_trunc('hour', now(), 'UTC'), p_reader)
  ON CONFLICT (since, reader) DO UPDATE SET reads = r.reads + 1 WHERE r.reads < p_reader_limit;
  IF NOT FOUND THEN RETURN 'reader'; END IF;

  INSERT INTO public.document_reads AS r (since, reader) VALUES (today, 'everyone')
  ON CONFLICT (since, reader) DO UPDATE SET reads = r.reads + 1 WHERE r.reads < p_daily_limit;
  IF NOT FOUND THEN RETURN 'everyone'; END IF;

  RETURN 'ok';
END;
$$;
REVOKE EXECUTE ON FUNCTION public.count_document_read(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.count_document_read(text, integer, integer) TO service_role;
