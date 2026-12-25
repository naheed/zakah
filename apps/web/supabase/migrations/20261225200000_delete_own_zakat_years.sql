-- "Delete All Data" in Settings also removes a person's zakat years and hawl date.
-- Without these policies the database keeps the rows and reports no error.
DROP POLICY IF EXISTS "Users can delete their own zakat years" ON public.zakat_years;
CREATE POLICY "Users can delete their own zakat years" ON public.zakat_years
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own hawl settings" ON public.hawl_settings;
CREATE POLICY "Users can delete their own hawl settings" ON public.hawl_settings
  FOR DELETE TO authenticated USING (auth.uid() = user_id);
