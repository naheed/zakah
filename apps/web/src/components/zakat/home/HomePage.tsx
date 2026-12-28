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
import { type ReactNode, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { calculateZakat, formatCurrency } from "@zakatflow/core";
import { useAssetPersistence } from "@/hooks/useAssetPersistence";
import { useAuth } from "@/hooks/useAuth";
import { useDonationPersistence } from "@/hooks/useDonationPersistence";
import { useNisab } from "@/hooks/useNisab";
import type { SavedCalculation } from "@/hooks/useSavedCalculations";
import { useZakatPersistence } from "@/hooks/useZakatPersistence";
import { formatTotals, getDonationsLink, getTotal } from "@/lib/donationCurrency";
import { getMetalPrices } from "@/lib/region";
import { getDueText } from "@/lib/zakatYear";
import type { AssetAccount } from "@/types/assets";
import { DeviceOnlyNote } from "@/components/DeviceOnlyNote";
import { AccountRow } from "@/components/assets/AccountRow";
import { LeftToGive } from "@/components/donations/LeftToGive";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/ui/confirm";
import { ListRow } from "@/components/ui/list-row";
import { Skeleton } from "@/components/ui/skeleton";
import { Footer } from "../Footer";
import { ReportRow } from "./ReportRow";

interface HomePageProps {
  reports: SavedCalculation[];
  isLoading: boolean;
  /** Starts or continues the calculation */
  onNext: () => void;
  onOpenReport: (report: SavedCalculation) => void;
  /** Opens the report that is in this browser now */
  onOpenCurrent: () => void;
  onStartOver: () => void;
}

/** Home for someone who has been here before: what is left to give, their reports and their accounts. */
export function HomePage({ reports, isLoading, onNext, onOpenReport, onOpenCurrent, onStartOver }: HomePageProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { stepIndex, uploadedDocuments, lastUpdated, reportReady, savedCalculationId, formData } = useZakatPersistence();
  const { summary, hawlSettings, loading: donationsLoading } = useDonationPersistence();
  const { fetchAccounts } = useAssetPersistence();
  const { data: prices } = useNisab();
  const [accounts, setAccounts] = useState<AssetAccount[] | null>(null);

  useEffect(() => {
    if (user) void fetchAccounts().then(setAccounts);
  }, [user, fetchAccounts]);

  const latest = reports[0];
  const isUnfinished = !reportReady && (stepIndex > 0 || uploadedDocuments.length > 0);
  const metalPrices = getMetalPrices(prices, formData.currency);
  // The report that is open now (such as one from a report link) comes before older saved ones
  const zakatDue = reportReady ? calculateZakat(formData, metalPrices.silver, metalPrices.gold).zakatDue : latest?.zakat_due ?? 0;
  const currency = (reportReady ? formData.currency : latest?.form_data.currency) ?? "USD";

  const year = summary?.zakatYear;
  const calendar = hawlSettings?.calendar_type ?? "gregorian";
  /** The person closed the last year, so the report belongs to it and nothing is due yet. */
  const isNextYear = !!summary && summary.zakatYear.calculated_amount === 0 && summary.daysRemaining > 0;
  /** Donations count towards the amount of the tracked year. A newer report changes it only when the person says so. */
  const due = year?.calculated_amount || zakatDue;
  const dueCurrency = (year?.calculated_amount && summary?.currency) || currency;
  const isOtherAmount = !isNextYear && zakatDue > 0 && (Math.abs(due - zakatDue) > 1 || dueCurrency !== currency);
  const given = getTotal(summary?.donations ?? [], dueCurrency);
  const firstName = user?.user_metadata?.full_name?.split(" ")[0];
  const restart = () => { onStartOver(); onNext(); };

  if (isLoading || donationsLoading) {
    return (
      <Page>
        <h1 className="sr-only">Home</h1>
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </Page>
    );
  }

  return (
    <Page>
      <h1 className="text-xl font-semibold text-foreground">{firstName ? `Welcome back, ${firstName}` : "Welcome back"}</h1>

      {isUnfinished ? (
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Your calculation is not finished</h2>
            {lastUpdated && (
              <p className="text-muted-foreground">
                Last changed {lastUpdated.toLocaleString("en-US", { month: "long", day: "numeric", hour: "numeric", minute: "2-digit" })}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-4">
            <Button onClick={onNext}>Continue</Button>
            <Confirm
              title="Start a new calculation?"
              action="Start over"
              onConfirm={restart}
              trigger={<Button variant="outline">New calculation</Button>}
            >
              This clears the amounts you entered in the unfinished one. Your saved reports stay.
            </Confirm>
          </div>
        </section>
      ) : !reportReady && !latest ? (
        <section className="space-y-4">
          <p className="text-muted-foreground">Answer a few questions about what you own and owe. It takes a few minutes.</p>
          <Button onClick={onNext}>Start calculating</Button>
        </section>
      ) : (
        <section className="space-y-4">
          {isNextYear ? (
            <h2 className="text-lg font-semibold text-foreground">Your next Zakat is {getDueText(year!, calendar).replace("Due", "due")}</h2>
          ) : due > 0 ? (
            <LeftToGive due={due} given={given} currency={dueCurrency} />
          ) : (
            <h2 className="text-lg font-semibold text-foreground">No Zakat due</h2>
          )}
          {isOtherAmount && (
            <p className="text-muted-foreground">
              Your latest report says {formatCurrency(zakatDue, currency)}.{" "}
              <Link to={getDonationsLink(zakatDue, currency)} className="text-primary underline underline-offset-4 hover:no-underline">Change the amount to give</Link>
            </p>
          )}
          <div className="flex flex-wrap gap-4">
            {due > 0 && !isNextYear && given < due
              ? <Button onClick={() => navigate(year ? "/donations?add=1" : getDonationsLink(zakatDue, currency, "add=1&"))}>Add a donation</Button>
              : <Button onClick={restart}>New calculation</Button>}
            {due > 0 && !isNextYear && given < due && <Button variant="outline" onClick={restart}>New calculation</Button>}
          </div>
        </section>
      )}

      {(latest || reportReady) && (
        <section>
          <SectionTitle to="/calculations">Reports</SectionTitle>
          <ul>
            {reportReady && !reports.some(report => report.id === savedCalculationId) && (
              <li><ListRow title="This calculation" detail="In this browser" value={formatCurrency(zakatDue, currency)} onClick={onOpenCurrent} /></li>
            )}
            {reports.slice(0, 3).map(report => <li key={report.id}><ReportRow report={report} onOpen={onOpenReport} /></li>)}
          </ul>
        </section>
      )}

      {summary && summary.donations.length > 0 && (
        <section>
          <SectionTitle to="/donations">Donations</SectionTitle>
          <p className="text-muted-foreground">
            You recorded {summary.donations.length === 1 ? "1 donation" : `${summary.donations.length} donations`}, {formatTotals(summary.donations)} in all.
          </p>
        </section>
      )}

      {user && accounts && (
        <section>
          <SectionTitle to="/assets">Accounts</SectionTitle>
          <ul>
            {accounts.slice(0, 3).map(account => <li key={account.id}><AccountRow account={account} /></li>)}
          </ul>
          {accounts.length === 0 && (
            <ListRow to="/assets/add" title="Add an account" detail="Then the calculator can fill in its amounts" />
          )}
        </section>
      )}

      {!user && <DeviceOnlyNote />}
    </Page>
  );
}

function Page({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="mx-auto min-h-[calc(100dvh-4rem)] max-w-2xl space-y-12 px-6 py-12">{children}</div>
      <Footer />
    </>
  );
}

function SectionTitle({ to, children }: { to: string; children: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <h2 className="text-lg font-semibold text-foreground">{children}</h2>
      <Link to={to} aria-label={`All ${children.toLowerCase()}`} className="py-2 text-primary underline underline-offset-4 hover:no-underline">See all</Link>
    </div>
  );
}
