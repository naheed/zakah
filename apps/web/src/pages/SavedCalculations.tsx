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
import { useState } from "react";
import { Helmet } from "react-helmet-async";
import { useNavigate } from "react-router-dom";
import { Spinner, Trash } from "@phosphor-icons/react";
import { useAuth } from "@/hooks/useAuth";
import { useSharedCalculations } from "@/hooks/useCalculationShares";
import { useSavedCalculations, type SavedCalculation } from "@/hooks/useSavedCalculations";
import { useZakatPersistence } from "@/hooks/useZakatPersistence";
import { getPrimaryUrl } from "@/lib/domainConfig";
import { DeviceOnlyNote } from "@/components/DeviceOnlyNote";
import { PageTitle } from "@/components/layout/PageTitle";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/ui/confirm";
import { Footer } from "@/components/zakat/Footer";
import { ReportRow } from "@/components/zakat/home/ReportRow";

/** The person's own reports, then the ones shared with them. */
export default function SavedCalculations() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { calculations, loading, deleteCalculation } = useSavedCalculations();
  const { calculations: shared, loading: sharedLoading } = useSharedCalculations();
  const { startFresh } = useZakatPersistence();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const remove = async (id: string) => {
    setDeletingId(id);
    await deleteCalculation(id);
    setDeletingId(null);
  };
  /** The calculator reads the report when it opens */
  const open = (report: SavedCalculation) => {
    localStorage.setItem("zakat-load-calculation", JSON.stringify(report));
    navigate("/");
  };

  return (
    <div className="min-h-[calc(100dvh-4rem)]">
      <Helmet>
        <title>Reports | ZakatFlow</title>
        <link rel="canonical" href={getPrimaryUrl("/calculations")} />
        <meta property="og:url" content={getPrimaryUrl("/calculations")} />
      </Helmet>
      <main className="mx-auto max-w-2xl px-6 py-12">
        <PageTitle title="Reports">
          <Button onClick={() => { startFresh(); navigate("/?step=setup"); }}>New calculation</Button>
        </PageTitle>

        {authLoading || loading || sharedLoading ? (
          <Spinner className="mx-auto h-8 w-8 animate-spin text-primary" />
        ) : (
          <div className="space-y-12">
            {calculations.length > 0 ? (
              <ul>
                {calculations.map(report => (
                  <li key={report.id} className="flex items-center gap-2 border-b border-border">
                    <ReportRow report={report} onOpen={open} className="border-b-0" />
                    <Confirm
                      title="Delete this report?"
                      action="Delete report"
                      onConfirm={() => remove(report.id)}
                      trigger={(
                        <Button variant="ghost" size="icon" aria-label={`Delete ${report.name}`} disabled={deletingId === report.id} className="shrink-0 text-muted-foreground">
                          {deletingId === report.id ? <Spinner className="animate-spin" /> : <Trash />}
                        </Button>
                      )}
                    >
                      This deletes {report.name} for good.
                    </Confirm>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">No reports yet. Every calculation you finish is saved here.</p>
            )}

            {shared.length > 0 && (
              <section>
                <h2 className="text-lg font-semibold text-foreground">Shared with you</h2>
                <ul>{shared.map(report => <li key={report.id}><ReportRow report={report} onOpen={open} /></li>)}</ul>
              </section>
            )}

            {!user && calculations.length > 0 && <DeviceOnlyNote />}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
