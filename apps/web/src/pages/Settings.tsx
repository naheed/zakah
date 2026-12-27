/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

import { type ReactNode, useState } from "react";
import { Helmet } from "react-helmet-async";
import { useNavigate } from "react-router-dom";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { calculateNisab, formatCurrency, type NisabStandard, ZAKAT_PRESETS, DEFAULT_CONFIG } from "@zakatflow/core";
import { useAuth } from "@/hooks/useAuth";
import { useDonationPersistence } from "@/hooks/useDonationPersistence";
import { useNisab } from "@/hooks/useNisab";
import { usePrivacyVault } from "@/hooks/usePrivacyVault";
import { useZakatPersistence } from "@/hooks/useZakatPersistence";
import { supabase } from "@/integrations/supabase/runtimeClient";
import { getPrimaryUrl } from "@/lib/domainConfig";
import { getMetalPrices } from "@/lib/region";
import { forgetSharedKeys } from "@/lib/reportShares";
import { formatDay, getDueText } from "@/lib/zakatYear";
import { ZakatYearDialog } from "@/components/donations/ZakatYearDialog";
import { PageTitle } from "@/components/layout/PageTitle";
import { SecuritySettings } from "@/components/settings/SecuritySettings";
import { Confirm } from "@/components/ui/confirm";
import { Label } from "@/components/ui/label";
import { ListRow } from "@/components/ui/list-row";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { CountryPicker } from "@/components/zakat/CountryPicker";
import { Footer } from "@/components/zakat/Footer";
import { MethodSelect, getMethodSummary } from "@/components/zakat/MethodPicker";

const THEMES = [["light", "Light"], ["dark", "Dark"], ["system", "Same as this device"]];

export default function Settings() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { theme, setTheme } = useTheme();
  const { formData, updateFormData, resetCalculator } = useZakatPersistence();
  const { resetVault } = usePrivacyVault();
  const { summary, hawlSettings, loading: yearLoading, setHawlSettings } = useDonationPersistence();
  const { data: nisabData } = useNisab();
  const [isDeleting, setIsDeleting] = useState(false);
  const [isChangingYear, setIsChangingYear] = useState(false);

  // --- Deletion Logic ---
  const deleteSavedData = async (userId: string) => {
    // Supabase returns errors instead of throwing them
    const rows = async <T,>(query: PromiseLike<{ data: T[] | null; error: Error | null }>) => {
      const { data, error } = await query;
      if (error) throw error;
      return data ?? [];
    };
    // The server must end each connection at the bank service before its token is deleted
    if ((await rows(supabase.from('plaid_items').select('id').eq('user_id', userId))).length > 0) {
      const { error } = await supabase.functions.invoke('disconnect-banks');
      if (error) throw error;
    }
    await rows(supabase.from('donations').delete().eq('user_id', userId));
    // Deleting a portfolio also deletes its accounts, statements and amounts
    for (const table of ['portfolios', 'zakat_years', 'hawl_settings'] as const) {
      await rows(supabase.from(table).delete().eq('user_id', userId));
      // Without permission to delete, the database keeps the rows and reports no error
      const left = await rows(supabase.from(table).select('id').eq('user_id', userId));
      if (left.length > 0) throw new Error(`${table} could not be deleted`);
    }
    await rows(supabase.from('zakat_calculation_shares').delete().eq('owner_id', userId));
    await rows(supabase.from('zakat_calculations').delete().eq('user_id', userId));
  };

  const clearLocalData = () => {
    resetCalculator();
    localStorage.removeItem('zakat_private_key');
    localStorage.removeItem('zakat-guest-history');
    localStorage.removeItem('zakat-donations');
    forgetSharedKeys();
  };

  const handleClearLocalData = async () => {
    setIsDeleting(true);
    try {
      clearLocalData();
      // A signed-in person still needs their key to read the data in their account
      if (!user) await resetVault();
      toast.success('This device is cleared');
      navigate('/');
    } catch (error) {
      console.error('Error clearing local data:', error);
      toast.error('This device could not be cleared. Please try again.');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDeleteAllData = async () => {
    if (!user) return;
    setIsDeleting(true);
    try {
      await deleteSavedData(user.id);
      clearLocalData();
      await resetVault();
      toast.success('All your data is deleted');
      navigate('/');
    } catch (error) {
      console.error('Error deleting data:', error);
      toast.error('Could not delete all of your data. Please try again.');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!user) return;
    setIsDeleting(true);
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) throw new Error("Not authenticated");
      const { error: functionError } = await supabase.functions.invoke('delete-account', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (functionError) throw functionError;
      localStorage.removeItem('zakat_private_key');
      await signOut();
      toast.success('Your account is deleted');
      navigate('/account-deleted');
    } catch (error) {
      console.error('Error deleting account:', error);
      toast.error('Your account could not be deleted. Please try again or contact us.');
    } finally {
      setIsDeleting(false);
    }
  };

  const { silver, gold } = getMetalPrices(nisabData, formData.currency);
  const rules = (ZAKAT_PRESETS[formData.madhab] ?? DEFAULT_CONFIG).thresholds.nisab;
  const goldOnly = rules.gold_only_standard !== rules.default_standard && rules.gold_only_standard;
  const getNisab = (standard: NisabStandard) =>
    formatCurrency(calculateNisab(silver, gold, standard, rules.gold_grams, rules.silver_grams), formData.currency);
  const calendar = hawlSettings?.calendar_type ?? (formData.calendarType === "solar" ? "gregorian" : "hijri");
  const year = summary?.zakatYear;

  return (
    <div className="min-h-[calc(100dvh-4rem)]">
      <Helmet>
        <title>Settings | ZakatFlow</title>
        <meta name="description" content="Choose your country, method and nisab, and what happens to your data." />
        <link rel="canonical" href={getPrimaryUrl("/settings")} />
      </Helmet>
      <main className="mx-auto max-w-2xl px-6 py-12">
        <PageTitle title="Settings" />
        <div className="space-y-12">
          <Section title="Calculation">
            <CountryPicker data={formData} updateData={updateFormData} className="border-b border-border py-4 [&_label]:font-normal" />
            <Choice label="Method" detail={getMethodSummary(formData.madhab)}>
              <MethodSelect value={formData.madhab} onChange={(madhab) => updateFormData({ madhab })} />
            </Choice>
            <Choice label="Nisab" detail={`Below this amount no Zakat is due. Your method uses ${rules.default_standard}${goldOnly ? `, or ${goldOnly} if gold is all you have` : ""}.`}>
              <Select value={formData.nisabStandard} onValueChange={(standard) => updateFormData({ nisabStandard: standard as NisabStandard })}>
                <SelectTrigger aria-label="Nisab" className="h-12"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="silver">Silver, {getNisab("silver")}</SelectItem>
                  <SelectItem value="gold">Gold, {getNisab("gold")}</SelectItem>
                </SelectContent>
              </Select>
            </Choice>
            <div className="flex items-start justify-between gap-4 border-b border-border py-4">
              <div>
                <Label htmlFor="household" className="text-base font-normal text-foreground">Include my spouse</Label>
                <p id="household-detail" className="text-sm text-muted-foreground">
                  Leave out assets that belong to your children. Children are encouraged to work out their own Zakat separately, so that they build the habit.
                </p>
              </div>
              <Switch id="household" aria-describedby="household-detail" checked={formData.isHousehold} onCheckedChange={(isHousehold) => updateFormData({ isHousehold })} className="mt-1" />
            </div>
            <ListRow
              title="Zakat year"
              detail={year ? `Started ${formatDay(year.hawl_start, calendar)}. ${getDueText(year, calendar)}.` : "Not set yet"}
              disabled={yearLoading}
              onClick={() => setIsChangingYear(true)}
            />
          </Section>

          <Section title="Appearance">
            <RadioGroup aria-label="Appearance" value={theme} onValueChange={setTheme} className="gap-0">
              {THEMES.map(([value, label]) => (
                <label key={value} htmlFor={`theme-${value}`} className="flex min-h-14 cursor-pointer items-center gap-4 border-b border-border">
                  <RadioGroupItem id={`theme-${value}`} value={value} /> {label}
                </label>
              ))}
            </RadioGroup>
          </Section>

          <SecuritySettings />

          <Section title="Your data">
            <Confirm
              title="Clear this device?"
              action="Clear this device"
              onConfirm={handleClearLocalData}
              trigger={<ListRow title="Clear this device" detail="Removes what is stored in this browser" destructive disabled={isDeleting} />}
            >
              This removes all calculations and donations stored in this browser.{user && " What is saved in your account stays."}
            </Confirm>
            {user && (
              <>
                <Confirm
                  title="Delete all your data?"
                  action="Delete all data"
                  onConfirm={handleDeleteAllData}
                  trigger={<ListRow title="Delete all data" detail="Removes your reports, accounts, bank links, donations and shares" destructive disabled={isDeleting} />}
                >
                  This deletes your reports, accounts, bank links, donations and shares, here and in your account, for good. Your account stays active.
                  We keep anonymous totals that can't be linked to you.
                </Confirm>
                <Confirm
                  title="Delete your account?"
                  action="Delete account"
                  onConfirm={handleDeleteAccount}
                  trigger={<ListRow title="Delete account" detail="Removes your account and all data in it" destructive disabled={isDeleting} />}
                >
                  This deletes your account, your reports and what you shared, for good. You are signed out right away.
                  We keep anonymous totals that can't be linked to you.
                </Confirm>
              </>
            )}
          </Section>
        </div>
      </main>
      <Footer />
      {isChangingYear && (
        <ZakatYearDialog start={year?.hawl_start} calendar={calendar} onSave={setHawlSettings} onClose={() => setIsChangingYear(false)} />
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      {children}
    </section>
  );
}

/** A setting with its choices beside it, or below it on a phone */
function Choice({ label, detail, children }: { label: string; detail: string; children: ReactNode }) {
  return (
    <div className="flex flex-col justify-between gap-3 border-b border-border py-4 sm:flex-row sm:items-center">
      <div>
        <p className="text-foreground">{label}</p>
        <p className="text-sm text-muted-foreground">{detail}</p>
      </div>
      <div className="w-full shrink-0 sm:w-64">{children}</div>
    </div>
  );
}
