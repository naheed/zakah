-- Sharing a report with a spouse. The recipient reads an encrypted copy in the share itself, never the report of the owner.

-- So that the recipient sees who shared it
ALTER TABLE public.zakat_calculation_shares ADD COLUMN IF NOT EXISTS owner_email TEXT;

-- Recipients could change every column of a share, and so point it at any report
DROP POLICY IF EXISTS "Recipients can accept shares" ON public.zakat_calculation_shares;
DROP FUNCTION IF EXISTS public.is_share_recipient(uuid);

DROP POLICY IF EXISTS "Users can view own or shared calculations" ON public.zakat_calculations;
DROP POLICY IF EXISTS "Users can view their own calculations" ON public.zakat_calculations;
CREATE POLICY "Users can view their own calculations" ON public.zakat_calculations
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- It ran with full rights and answered a wrong version number with the saved report, whoever asked. Nothing uses it.
DROP FUNCTION IF EXISTS public.update_calculation_with_version(uuid, uuid, jsonb, text, numeric, boolean, integer);

-- A person shares only their own reports, and only under their own email address
DROP POLICY IF EXISTS "Owners can create shares" ON public.zakat_calculation_shares;
CREATE POLICY "Owners can create shares" ON public.zakat_calculation_shares
  FOR INSERT TO authenticated WITH CHECK (
    auth.uid() = owner_id
    AND owner_email = public.get_authenticated_email()
    AND shared_with_user_id IS NULL
    AND EXISTS (SELECT 1 FROM public.zakat_calculations c WHERE c.id = calculation_id AND c.user_id = auth.uid())
  );

-- The copy changes with the report. Who shared what with whom never does.
DROP POLICY IF EXISTS "Owners can update the copy" ON public.zakat_calculation_shares;
CREATE POLICY "Owners can update the copy" ON public.zakat_calculation_shares
  FOR UPDATE TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
REVOKE UPDATE ON public.zakat_calculation_shares FROM anon, authenticated;
GRANT UPDATE (encrypted_form_data, encrypted_symmetric_key) ON public.zakat_calculation_shares TO authenticated;

DROP POLICY IF EXISTS "Recipients can remove shares" ON public.zakat_calculation_shares;
CREATE POLICY "Recipients can remove shares" ON public.zakat_calculation_shares
  FOR DELETE TO authenticated USING (
    auth.uid() = shared_with_user_id OR shared_with_email = public.get_authenticated_email()
  );
