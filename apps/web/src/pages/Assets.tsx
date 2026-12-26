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
import { useNavigate } from "react-router-dom";
import { Spinner } from "@phosphor-icons/react";
import { formatCurrency, type UploadedDocument } from "@zakatflow/core";
import { useAssetPersistence } from "@/hooks/useAssetPersistence";
import { useAuth } from "@/hooks/useAuth";
import { useCurrency } from "@/hooks/useCurrency";
import { useZakatPersistence } from "@/hooks/useZakatPersistence";
import { getPrimaryUrl } from "@/lib/domainConfig";
import { formatTotals } from "@/lib/donationCurrency";
import { listAmounts } from "@/lib/formAmounts";
import type { AssetAccount } from "@/types/assets";
import { AccountRow } from "@/components/assets/AccountRow";
import { PageTitle } from "@/components/layout/PageTitle";
import { Button } from "@/components/ui/button";
import { Footer } from "@/components/zakat/Footer";

const getTotal = (doc: UploadedDocument) => listAmounts(doc.extractedData).reduce((sum, [, value]) => sum + value, 0);

/** The accounts a person keeps for next time, with their total. */
export default function Assets() {
  const navigate = useNavigate();
  const currency = useCurrency();
  const { user, loading: authLoading } = useAuth();
  const { fetchAccounts } = useAssetPersistence();
  const { uploadedDocuments } = useZakatPersistence();
  const [accounts, setAccounts] = useState<AssetAccount[] | null>(null);

  useEffect(() => {
    if (user) void fetchAccounts().then(setAccounts);
  }, [user, fetchAccounts]);

  const isLoading = authLoading || (!!user && !accounts);
  const total = formatTotals((accounts ?? []).map(account => ({ amount: account.balance ?? 0, currency: account.currency ?? currency })));

  return (
    <div className="min-h-[calc(100dvh-4rem)]">
      <Helmet>
        <title>Accounts | ZakatFlow</title>
        <link rel="canonical" href={getPrimaryUrl("/assets")} />
      </Helmet>
      <main className="mx-auto max-w-2xl px-6 py-12">
        <PageTitle title="Accounts">
          {user && <Button onClick={() => navigate("/assets/add")}>Add an account</Button>}
        </PageTitle>

        <div className="space-y-12">
          {isLoading ? (
            <Spinner className="mx-auto h-8 w-8 animate-spin text-primary" />
          ) : !user ? (
            <section className="space-y-6">
              <p className="text-muted-foreground">Sign in to link your bank or save an account. The calculator can then fill in the amounts, this year and next.</p>
              <Button onClick={() => navigate("/auth")}>Sign in</Button>
            </section>
          ) : !accounts?.length ? (
            <p className="text-muted-foreground">No accounts yet. Add one, and the calculator can fill in its amounts, this year and next.</p>
          ) : (
            <section>
              <h2 className="text-lg font-semibold text-foreground">Total</h2>
              <p className="break-words text-2xl font-semibold tabular-nums text-foreground">
                {total}
              </p>
              <ul className="mt-6">{accounts.map(account => <li key={account.id}><AccountRow account={account} /></li>)}</ul>
            </section>
          )}

          {uploadedDocuments.length > 0 && (
            <section>
              <h2 className="text-lg font-semibold text-foreground">Statements in this calculation</h2>
              <p className="text-muted-foreground">The amounts we read from them are on this device.</p>
              <ul className="mt-2">
                {uploadedDocuments.map(doc => (
                  <li key={doc.id} className="flex min-h-14 items-center justify-between gap-4 border-b border-border py-3">
                    <span className="min-w-0">
                      <span className="block break-words text-foreground">{doc.fileName || "Statement"}</span>
                      <span className="block text-sm text-muted-foreground">Added {new Date(doc.uploadedAt).toLocaleDateString("en-US", { dateStyle: "long" })}</span>
                    </span>
                    <span className="tabular-nums text-foreground">{formatCurrency(getTotal(doc), currency)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
