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
import { formatCurrency } from "@zakatflow/core";
import { useQuery } from "@tanstack/react-query";
import { Spinner, Trash } from "@phosphor-icons/react";
import { useAuth } from "@/hooks/useAuth";
import { useSavedCalculations, type SavedCalculation } from "@/hooks/useSavedCalculations";
import { useToast } from "@/hooks/use-toast";
import { useZakatPersistence } from "@/hooks/useZakatPersistence";
import { describeReportBasis } from "@/lib/reportBasis";
import { listReceived, removeShare } from "@/lib/reportShares";
import { getPrimaryUrl } from "@/lib/domainConfig";
import { DeviceOnlyNote } from "@/components/DeviceOnlyNote";
import { PageTitle } from "@/components/layout/PageTitle";
import { Button } from "@/components/ui/button";
import { ListRow } from "@/components/ui/list-row";
import { Confirm } from "@/components/ui/confirm";
import { Footer } from "@/components/zakat/Footer";
import { ReportRow } from "@/components/zakat/home/ReportRow";

/** The person's own reports, then the ones shared with them. */
export default function SavedCalculations() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { calculations, unopened, loading, hasFailed, deleteCalculation } = useSavedCalculations();
  const { toast } = useToast();
  const { data: shared = [], isError: sharedFailed, refetch: refetchShared } = useQuery({
    queryKey: ["received-reports", user?.id],
    queryFn: () => listReceived(user!.id),
    enabled: !!user,
    retry: 1,
  });
  const { startFresh } = useZakatPersistence();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const remove = async (id: string) => {
    setDeletingId(id);
    await deleteCalculation(id);
    setDeletingId(null);
  };
  const removeShared = async (id: string) => {
    try {
      await removeShare(id);
    } catch (error) {
      console.error("Could not remove a shared report:", error);
      toast({ title: "The report could not be removed", description: "Please try again.", variant: "destructive" });
    }
    await refetchShared();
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

        {authLoading || loading ? (
          <Spinner className="mx-auto h-8 w-8 animate-spin text-primary" />
        ) : (
          <div className="space-y-12">
            {calculations.length > 0 ? (
              <ul>
                {calculations.map(report => (
                  <li key={report.id} className="flex items-start gap-2 border-b border-border sm:items-center">
                    <ReportRow report={report} onOpen={open} showBasis className="border-b-0" />
                    <Confirm
                      title="Delete this report?"
                      action="Delete report"
                      onConfirm={() => remove(report.id)}
                      trigger={(
                        <Button variant="ghost" size="icon" aria-label={`Delete ${report.name}`} disabled={deletingId === report.id} className="mt-0.5 shrink-0 text-muted-foreground sm:mt-0">
                          {deletingId === report.id ? <Spinner className="animate-spin" /> : <Trash />}
                        </Button>
                      )}
                    >
                      This deletes {report.name} for good.
                    </Confirm>
                  </li>
                ))}
              </ul>
            ) : unopened.length === 0 && !hasFailed && (
              <p className="text-muted-foreground">No reports yet. Every calculation you finish is saved here.</p>
            )}

            {unopened.length > 0 && (
              <section>
                <h2 className="text-lg font-semibold text-foreground">Saved in another browser</h2>
                <p className="mt-2 text-muted-foreground">
                  {unopened.length === 1 ? "1 report opens" : `${unopened.length} reports open`} only in the browser you saved {unopened.length === 1 ? "it" : "them"} with.
                  Open ZakatFlow there while signed in. After that, {unopened.length === 1 ? "it opens" : "they open"} here too.
                </p>
                <Confirm
                  title={unopened.length === 1 ? "Delete this report?" : `Delete these ${unopened.length} reports?`}
                  action="Delete"
                  onConfirm={async () => { for (const id of unopened) await deleteCalculation(id); }}
                  trigger={<Button variant="link" className="px-0 font-normal underline">I can't use that browser any more</Button>}
                >
                  Without that browser, nobody can open {unopened.length === 1 ? "this report" : "these reports"}. Deleting removes {unopened.length === 1 ? "it" : "them"} from your account for good.
                </Confirm>
              </section>
            )}

            {shared.length > 0 && (
              <section>
                <h2 className="text-lg font-semibold text-foreground">Shared with you</h2>
                <ul>
                  {shared.map(({ id, from, report }) => {
                    const name = report?.name ?? "Zakat report";
                    return (
                      <li key={id} className="flex items-start gap-2 border-b border-border sm:items-center">
                        <ListRow
                          to={`/shared/${id}`}
                          title={name}
                          detail={(
                            <>
                              {`From ${from ?? "someone else"}. ${report ? `Saved ${new Date(report.savedAt).toLocaleDateString("en-US", { dateStyle: "long" })}` : "Open it with the link they sent you."}`}
                              {report && <span className="block">{describeReportBasis(report.formData, report.prices)}</span>}
                            </>
                          )}
                          value={report && (report.isAboveNisab ? formatCurrency(report.zakatDue, report.formData.currency) : "No Zakat due")}
                          className="border-b-0"
                        />
                        <Confirm
                          title="Remove this report?"
                          action="Remove report"
                          onConfirm={() => removeShared(id)}
                          trigger={<Button variant="ghost" size="icon" aria-label={`Remove ${name}`} className="mt-0.5 shrink-0 text-muted-foreground sm:mt-0"><Trash /></Button>}
                        >
                          You can no longer open it, unless {from ?? "the person who shared it"} shares it with you again. Their own report stays.
                        </Confirm>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
            {sharedFailed && <p role="alert" className="text-muted-foreground">We couldn't load the reports shared with you. Reload the page to try again.</p>}

            {!user && calculations.length > 0 && <DeviceOnlyNote />}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
