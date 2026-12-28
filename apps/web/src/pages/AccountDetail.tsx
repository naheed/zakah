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

import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { useNavigate, useParams } from "react-router-dom";
import { Spinner } from "@phosphor-icons/react";
import { toast } from "sonner";
import { formatCurrency, getCategoryLabel, parseDay } from "@zakatflow/core";
import { content } from "@/content";
import { useAssetPersistence } from "@/hooks/useAssetPersistence";
import { useAuth } from "@/hooks/useAuth";
import { getPrimaryUrl } from "@/lib/domainConfig";
import { getInstitutionDisplayName } from "@/lib/institutionLogos";
import type { AssetAccount, AssetLineItem, AssetSnapshot } from "@/types/assets";
import { getAccountName } from "@/components/assets/AccountRow";
import { PageTitle } from "@/components/layout/PageTitle";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/ui/confirm";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Footer } from "@/components/zakat/Footer";

const ACCOUNTS = { to: "/assets", label: "Accounts" };
/** An account that was typed in has its own type as the kind of its one amount. */
const getKind = (category: string) => (content.assets.accountTypeLabels as Record<string, string>)[category] ?? getCategoryLabel(category);
const formatDate = (day: string) => parseDay(day).toLocaleDateString("en-US", { dateStyle: "long" });

/** One account: what it held on the day of a statement. */
export default function AccountDetail() {
  const navigate = useNavigate();
  const { accountId } = useParams<{ accountId: string }>();
  const { user, loading: authLoading } = useAuth();
  const { fetchAccounts, fetchSnapshots, fetchLineItems, deleteAccount } = useAssetPersistence();
  const [account, setAccount] = useState<AssetAccount | null>(null);
  const [statements, setStatements] = useState<AssetSnapshot[]>([]);
  const [statementId, setStatementId] = useState<string | null>(null);
  const [items, setItems] = useState<AssetLineItem[] | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) navigate("/auth", { state: { returnTo: `/assets/${accountId}` } });
  }, [authLoading, user, accountId, navigate]);

  useEffect(() => {
    if (!user || !accountId) return;
    void (async () => {
      setIsLoading(true);
      const found = (await fetchAccounts()).find(({ id }) => id === accountId) ?? null;
      const saved = found ? await fetchSnapshots(accountId) : [];
      setAccount(found);
      setStatements(saved);
      setStatementId(saved[0]?.id ?? null);
      setIsLoading(false);
    })();
  }, [user, accountId, fetchAccounts, fetchSnapshots]);

  useEffect(() => {
    if (!statementId) return;
    let isCurrent = true;
    setItems(null);
    void fetchLineItems(statementId).then(found => { if (isCurrent) setItems(found); });
    return () => { isCurrent = false; };
  }, [statementId, fetchLineItems]);

  const remove = async () => {
    if (!accountId) return;
    setIsDeleting(true);
    const isDeleted = await deleteAccount(accountId);
    setIsDeleting(false);
    if (!isDeleted) return toast.error("The account was not deleted. Please try again.");
    toast.success("Account deleted");
    navigate("/assets");
  };

  if (authLoading || isLoading || !user) {
    return (
      <div className="flex min-h-[calc(100dvh-4rem)] items-center justify-center">
        <Spinner className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!account) {
    return (
      <main className="mx-auto min-h-[calc(100dvh-4rem)] max-w-2xl px-6 py-12">
        <PageTitle title="This account was not found" description="It may have been deleted." parent={ACCOUNTS} />
      </main>
    );
  }

  const institution = getInstitutionDisplayName(account.institution_name);
  const statement = statements.find(({ id }) => id === statementId);

  return (
    <div className="min-h-[calc(100dvh-4rem)]">
      <Helmet>
        <title>{`${institution} | ZakatFlow`}</title>
        <link rel="canonical" href={getPrimaryUrl(`/assets/${accountId}`)} />
      </Helmet>
      <main className="mx-auto max-w-2xl px-6 py-12">
        <PageTitle title={institution} description={getAccountName(account)} parent={ACCOUNTS}>
          <Button onClick={() => navigate("/assets/add?by=statement")}>Upload a statement</Button>
        </PageTitle>

        <div className="space-y-12">
          {!statement ? <p className="text-muted-foreground">No statements yet.</p> : (
            <section>
              {statements.length > 1 ? (
                <Select value={statement.id} onValueChange={setStatementId}>
                  <SelectTrigger aria-label="Statement" className="mb-4 h-12 max-w-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>{statements.map(({ id, statement_date }) => <SelectItem key={id} value={id}>{formatDate(statement_date)}</SelectItem>)}</SelectContent>
                </Select>
              ) : <h2 className="text-lg font-semibold text-foreground">{formatDate(statement.statement_date)}</h2>}
              <p className="break-words text-2xl font-semibold tabular-nums text-foreground">{formatCurrency(statement.total_value, statement.currency)}</p>
              {!items ? <Spinner className="mx-auto mt-6 h-6 w-6 animate-spin text-primary" /> : (
                <ul className="mt-6">
                  {items.map(item => (
                    <li key={item.id} className="flex min-h-14 items-center justify-between gap-4 border-b border-border py-3">
                      <span className="min-w-0">
                        <span className="block break-words text-foreground">{item.description}</span>
                        <span className="block text-sm text-muted-foreground">{getKind(item.zakat_category)}</span>
                      </span>
                      <span className="tabular-nums text-foreground">{formatCurrency(item.amount, statement.currency)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          <Confirm
            title="Delete this account?"
            action="Delete account"
            onConfirm={remove}
            trigger={<Button variant="link" className="h-auto p-0 font-normal text-destructive underline" disabled={isDeleting}>Delete this account</Button>}
          >
            This deletes {institution} and {statements.length === 1 ? "its statement" : `its ${statements.length} statements`} for good.
          </Confirm>
        </div>
      </main>
      <Footer />
    </div>
  );
}
