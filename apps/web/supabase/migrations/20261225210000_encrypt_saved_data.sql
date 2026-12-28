-- Room for the encrypted form of saved assets, bank data and donations.
-- This only adds. The website encrypts each person's rows when they sign in, and works with rows in either form.
-- plaid_accounts and plaid_holdings already have the column.
ALTER TABLE public.asset_accounts   ADD COLUMN IF NOT EXISTS encrypted_payload TEXT;
ALTER TABLE public.asset_snapshots  ADD COLUMN IF NOT EXISTS encrypted_payload TEXT;
ALTER TABLE public.asset_line_items ADD COLUMN IF NOT EXISTS encrypted_payload TEXT;
ALTER TABLE public.plaid_items      ADD COLUMN IF NOT EXISTS encrypted_payload TEXT;
ALTER TABLE public.plaid_accounts   ADD COLUMN IF NOT EXISTS encrypted_payload TEXT;
ALTER TABLE public.plaid_holdings   ADD COLUMN IF NOT EXISTS encrypted_payload TEXT;
ALTER TABLE public.donations        ADD COLUMN IF NOT EXISTS encrypted_payload TEXT;
ALTER TABLE public.zakat_years      ADD COLUMN IF NOT EXISTS encrypted_payload TEXT;
ALTER TABLE public.hawl_settings    ADD COLUMN IF NOT EXISTS encrypted_payload TEXT;

-- Data is lost if its key is replaced, so an account's key can be removed but never swapped for another.
CREATE OR REPLACE FUNCTION public.keep_managed_key() RETURNS trigger
  LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF OLD.managed_key IS NOT NULL AND NEW.managed_key IS NOT NULL AND NEW.managed_key <> OLD.managed_key THEN
    RAISE EXCEPTION 'The encryption key of an account cannot be replaced';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS keep_managed_key ON public.user_profiles;
CREATE TRIGGER keep_managed_key BEFORE UPDATE ON public.user_profiles
  FOR EACH ROW EXECUTE FUNCTION public.keep_managed_key();
