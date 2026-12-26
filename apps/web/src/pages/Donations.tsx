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
import { useEffect, useMemo, useRef, useState } from "react";
import { Helmet } from "react-helmet-async";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Spinner } from "@phosphor-icons/react";
import { calculateZakat, formatCurrency, parseDay } from "@zakatflow/core";
import { useAuth } from "@/hooks/useAuth";
import { useDonationPersistence } from "@/hooks/useDonationPersistence";
import { useNisab } from "@/hooks/useNisab";
import { useZakatPersistence } from "@/hooks/useZakatPersistence";
import { getPrimaryUrl } from "@/lib/domainConfig";
import { formatTotals, getCurrencyName, readCurrency } from "@/lib/donationCurrency";
import { getMetalPrices } from "@/lib/region";
import { getDueText } from "@/lib/zakatYear";
import { type RecordedDonation, ZAKAT_RECIPIENT_CATEGORIES } from "@/types/donations";
import { DeviceOnlyNote } from "@/components/DeviceOnlyNote";
import { DonationDialog, type DonationValues } from "@/components/donations/DonationDialog";
import { LeftToGive } from "@/components/donations/LeftToGive";
import { ZakatYearDialog } from "@/components/donations/ZakatYearDialog";
import { PageTitle } from "@/components/layout/PageTitle";
import { Button } from "@/components/ui/button";
import { ListRow } from "@/components/ui/list-row";
import { Footer } from "@/components/zakat/Footer";

/** How many donations show before "Show more" */
const RECENT = 10;

/** What is left to give, and what was given. */
export default function Donations() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const { formData } = useZakatPersistence();
  const { data: prices, isLoading: pricesLoading } = useNisab();
  const {
    summary, hawlSettings, loading, addDonation, updateDonation, deleteDonation, setHawlSettings, setCalculatedAmount, startNewYear,
  } = useDonationPersistence();
  const [editing, setEditing] = useState<RecordedDonation | null>(null);
  const [isChangingYear, setIsChangingYear] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const isAdding = params.has("add");

  const calendar = hawlSettings?.calendar_type ?? (formData.calendarType === "solar" ? "gregorian" : "hijri");

  // The amount comes with a link from a report, or else from the calculation in this browser
  const linkedAmount = Number(params.get("zakatDue")) || 0;
  const calculatedCurrency = (linkedAmount > 0 && readCurrency(params.get("currency"))) || formData.currency;
  const calculated = useMemo(() => {
    if (linkedAmount > 0) return linkedAmount;
    if (pricesLoading) return 0;
    const { silver, gold } = getMetalPrices(prices, formData.currency);
    return calculateZakat(formData, silver, gold).zakatDue;
  }, [linkedAmount, formData, prices, pricesLoading]);

  const changeParams = (change: (next: URLSearchParams) => void, replace = false) => {
    const next = new URLSearchParams(params);
    change(next);
    setParams(next, { replace });
  };
  const track = async () => {
    await setCalculatedAmount(calculated, calendar, calculatedCurrency);
    if (linkedAmount) changeParams(next => { next.delete("zakatDue"); next.delete("currency"); }, true);
  };

  // The first amount needs no question. Any later one replaces an amount, so the person decides.
  const isTracking = useRef(false);
  const isFirstAmount = !loading && calculated > 0 && !summary;
  useEffect(() => {
    if (!isFirstAmount || isTracking.current) return;
    isTracking.current = true;
    void track().finally(() => { isTracking.current = false; });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFirstAmount]);

  if (authLoading || loading) {
    return (
      <div className="flex min-h-[calc(100dvh-4rem)] items-center justify-center">
        <Spinner className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const due = summary?.zakatYear.calculated_amount ?? 0;
  const hasNewAmount = !!summary && calculated > 0 && (Math.abs(calculated - due) > 1 || calculatedCurrency !== summary.currency);
  const latest = formatCurrency(calculated, calculatedCurrency);
  const donations = [...(summary?.donations ?? [])].sort((a, b) => b.donation_date.localeCompare(a.donation_date));
  const notCounted = donations.filter(({ currency }) => currency !== summary?.currency);
  const isComplete = due > 0 && summary!.remaining === 0;

  return (
    <div className="min-h-[calc(100dvh-4rem)]">
      <Helmet>
        <title>Donations | ZakatFlow</title>
        <link rel="canonical" href={getPrimaryUrl("/donations")} />
      </Helmet>
      <main className="mx-auto max-w-2xl px-6 py-12">
        <PageTitle title="Donations">
          {summary && <Button onClick={() => changeParams(next => next.set("add", "1"))}>Add a donation</Button>}
        </PageTitle>

        {!summary ? (
          <div className="space-y-6">
            <p className="text-muted-foreground">Work out your Zakat first. Then record what you give, and see here what is left.</p>
            <Button onClick={() => navigate("/")}>Work out your Zakat</Button>
          </div>
        ) : (
          <div className="space-y-12">
            <section className="space-y-4">
              {due > 0
                ? <LeftToGive due={due} given={summary.totalDonated} currency={summary.currency} />
                : <h2 className="text-lg font-semibold text-foreground">No amount for this year yet</h2>}
              {hasNewAmount && (
                <p role="status">
                  Your latest calculation is {latest}.{" "}
                  <Button variant="link" className="h-auto p-0 font-normal underline" onClick={track}>Use {latest}</Button>
                </p>
              )}
              <p className="text-muted-foreground">
                {getDueText(summary.zakatYear, calendar)}.{" "}
                <Button variant="link" className="h-auto p-0 font-normal underline" onClick={() => setIsChangingYear(true)}>Change the date</Button>
              </p>
              {isComplete && <Button variant="outline" onClick={() => startNewYear()}>Start the next year</Button>}
            </section>

            <section>
              <h2 className="mb-2 text-lg font-semibold text-foreground">What you gave</h2>
              {due > 0 && notCounted.length > 0 && (
                <p className="text-sm text-muted-foreground">
                  Your Zakat for this year is in {getCurrencyName(summary.currency)}, so {formatTotals(notCounted)} is not counted above. To count a donation, open it and enter its amount in {getCurrencyName(summary.currency)}.
                </p>
              )}
              {donations.length === 0 && <p className="text-muted-foreground">Nothing recorded yet. You can give your Zakat in parts.</p>}
              <ul>
                {donations.slice(0, showAll ? undefined : RECENT).map(donation => (
                  <li key={donation.id}>
                    <ListRow
                      title={donation.recipient_name}
                      detail={`${parseDay(donation.donation_date).toLocaleDateString("en-US", { dateStyle: "long" })}. ${ZAKAT_RECIPIENT_CATEGORIES[donation.recipient_category]?.english ?? ""}`}
                      value={formatCurrency(donation.amount, donation.currency)}
                      onClick={() => setEditing(donation)}
                    />
                  </li>
                ))}
              </ul>
              {!showAll && donations.length > RECENT && (
                <Button variant="link" className="h-14 p-0 font-normal underline" onClick={() => setShowAll(true)}>Show all {donations.length}</Button>
              )}
            </section>

            {!user && <DeviceOnlyNote />}
          </div>
        )}
      </main>
      <Footer />

      {isAdding && summary && (
        <DonationDialog currency={summary.currency} onSave={(values: DonationValues) => { void addDonation(values); }} onClose={() => changeParams(next => next.delete("add"), true)} />
      )}
      {editing && (
        <DonationDialog
          donation={editing}
          currency={summary!.currency}
          onSave={(values) => { void updateDonation(editing.id, values); }}
          onDelete={() => { void deleteDonation(editing.id); setEditing(null); }}
          onClose={() => setEditing(null)}
        />
      )}
      {isChangingYear && summary && (
        <ZakatYearDialog start={summary.zakatYear.hawl_start} calendar={calendar} onSave={setHawlSettings} onClose={() => setIsChangingYear(false)} />
      )}
    </div>
  );
}
