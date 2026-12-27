-- Keys for the report links that AI assistants give. The reports themselves are only in the links, encrypted.
-- Only the report-link function uses these tables: row level security is on, and there are no policies.
CREATE TABLE IF NOT EXISTS public.report_link_keys (
  day DATE PRIMARY KEY,
  public_key TEXT NOT NULL,
  private_key TEXT NOT NULL
);
ALTER TABLE public.report_link_keys ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.report_link_keys FROM anon, authenticated;
GRANT ALL ON public.report_link_keys TO service_role;

-- Links that someone turned off, until the key of that day is deleted
CREATE TABLE IF NOT EXISTS public.report_links_off (
  day DATE NOT NULL REFERENCES public.report_link_keys (day) ON DELETE CASCADE,
  point TEXT NOT NULL,
  PRIMARY KEY (day, point)
);
ALTER TABLE public.report_links_off ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.report_links_off FROM anon, authenticated;
GRANT ALL ON public.report_links_off TO service_role;
