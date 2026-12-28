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
import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from "react";
import { Helmet } from "react-helmet-async";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Spinner } from "@phosphor-icons/react";
import { getCategoryLabel, toDay } from "@zakatflow/core";
import { content } from "@/content";
import { useAssetPersistence } from "@/hooks/useAssetPersistence";
import { useAuth } from "@/hooks/useAuth";
import type { NewStatement } from "@/lib/statements";
import { useCurrency } from "@/hooks/useCurrency";
import { useExtractionFlow } from "@/hooks/useExtractionFlow";
import { useToast } from "@/hooks/use-toast";
import { PENSION_CATEGORIES } from "@/lib/accountImportMapper";
import { getPrimaryUrl } from "@/lib/domainConfig";
import { currencySymbol, hasLinkedBanks } from "@/lib/region";
import type { AccountType } from "@/types/assets";
import { PlaidMethod } from "@/components/assets/add/PlaidMethod";
import { PageTitle } from "@/components/layout/PageTitle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ListRow } from "@/components/ui/list-row";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ExtractionReview } from "@/components/zakat/ExtractionReview";
import { Footer } from "@/components/zakat/Footer";

/** The way of adding is in the address, so that Back returns to the choice. */
const WAYS = {
  bank: { title: "Link your bank", detail: "We read the balances for you" },
  statement: { title: "Upload a statement", detail: "AI reads the amounts, and you check them" },
  typing: { title: "Type it in", detail: "The name and the balance are enough" },
} as const;
type Way = keyof typeof WAYS;

export default function AddAccount() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const by = params.get("by");
  const way = by && by in WAYS ? by as Way : null;
  // Plaid is set up for banks in the US only
  const canLink = hasLinkedBanks({ currency: useCurrency() });
  const finish = () => navigate("/assets");

  useEffect(() => {
    if (!authLoading && !user) navigate("/auth", { state: { returnTo: "/assets/add" } });
  }, [authLoading, user, navigate]);

  if (!user) {
    return (
      <div className="flex min-h-[calc(100dvh-4rem)] items-center justify-center">
        <Spinner className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100dvh-4rem)]">
      <Helmet>
        <title>Add an account | ZakatFlow</title>
        <link rel="canonical" href={getPrimaryUrl("/assets/add")} />
      </Helmet>
      <main className="mx-auto max-w-2xl px-6 py-12">
        <PageTitle
          title={way ? WAYS[way].title : "Add an account"}
          parent={way ? { to: "/assets/add", label: "Add an account" } : { to: "/assets", label: "Accounts" }}
        />
        {way === "bank" ? <LinkedBank onSaved={finish} />
          : way === "statement" ? <StatementUpload onSaved={finish} />
            : way === "typing" ? <TypedAccount onSaved={finish} />
              : (
                <ul>
                  {Object.entries(WAYS).filter(([key]) => key !== "bank" || canLink).map(([key, { title, detail }]) => (
                    <li key={key}><ListRow to={`/assets/add?by=${key}`} title={title} detail={detail} /></li>
                  ))}
                </ul>
              )}
      </main>
      <Footer />
    </div>
  );
}

function LinkedBank({ onSaved }: { onSaved: () => void }) {
  const { toast } = useToast();
  const { saveStatement } = useAssetPersistence();

  const save = async (statements: NewStatement[]) => {
    const failed: string[] = [];
    // One at a time, because the first one can create the portfolio
    for (const statement of statements) {
      if (!(await saveStatement(statement, "PLAID_API")).success) failed.push(statement.accountName ?? statement.institutionName);
    }
    if (failed.length === 0) return onSaved();
    toast({ title: "Not every account was saved", description: `Please try again. Missing: ${failed.join(", ")}`, variant: "destructive" });
  };

  return <PlaidMethod mustSave onLinked={save} />;
}

function StatementUpload({ onSaved }: { onSaved: () => void }) {
  const flow = useExtractionFlow({ onSuccess: onSaved });
  const fileInput = useRef<HTMLInputElement>(null);

  const read = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = ""; // So that the same file can be tried again
    if (file) void flow.startUpload(file);
  };

  if (flow.reviewData && (flow.isReviewing || flow.isSaving)) {
    const { institutionName, accountName, accountType, documentDate, currency, lineItems } = flow.reviewData;
    return (
      <ExtractionReview
        initialData={{ institutionName, accountName, accountType, documentDate, currency, lineItems }}
        onConfirm={flow.confirmReview}
        onCancel={flow.reset}
        isSaving={flow.isSaving}
      />
    );
  }

  return (
    <div className="space-y-6">
      <p className="text-muted-foreground">PDF, PNG, JPG or WebP, up to 10 MB. Google's AI reads the file, and you check the amounts before we save them.</p>
      {flow.isError && <p role="alert" className="text-destructive">{flow.error}</p>}
      <input ref={fileInput} type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" onChange={read} className="hidden" aria-label="Statement" />
      <Button onClick={() => fileInput.current?.click()} disabled={flow.isLoading}>
        {flow.isLoading && <Spinner className="animate-spin" />}
        {flow.isLoading ? "Reading your statement..." : flow.isError ? "Choose another file" : "Choose a file"}
      </Button>
    </div>
  );
}

function TypedAccount({ onSaved }: { onSaved: () => void }) {
  const { toast } = useToast();
  const { persistExtraction } = useAssetPersistence();
  const currency = useCurrency();
  const [institution, setInstitution] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState<AccountType>("CHECKING");
  const [fund, setFund] = useState("PENSION_EQUITY");
  const [balance, setBalance] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    const items = [{ description: name || "Total balance", amount: parseFloat(balance), inferredCategory: type === "PENSION" ? fund : type, confidence: 1 }];
    const result = await persistExtraction(institution.trim(), toDay(), items, currency, undefined, name, undefined, type);
    setIsSaving(false);
    if (result.success) return onSaved();
    toast({ title: "The account was not saved", description: result.error, variant: "destructive" });
  };

  return (
    <form onSubmit={save} className="max-w-md space-y-6">
      <div className="space-y-2">
        <Label htmlFor="institution">Bank or company</Label>
        <Input id="institution" required pattern=".*\S.*" value={institution} onChange={(e) => setInstitution(e.target.value)} className="h-12" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="type">Kind of account</Label>
        <Select value={type} onValueChange={(value) => setType(value as AccountType)}>
          <SelectTrigger id="type" className="h-12"><SelectValue /></SelectTrigger>
          <SelectContent>
            {Object.entries(content.assets.accountTypeLabels).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      {type === "PENSION" && (
        <div className="space-y-2">
          <Label htmlFor="fund">Type of fund</Label>
          <Select value={fund} onValueChange={setFund}>
            <SelectTrigger id="fund" className="h-12"><SelectValue /></SelectTrigger>
            <SelectContent>
              {Object.keys(PENSION_CATEGORIES).map(id => <SelectItem key={id} value={id}>{getCategoryLabel(id)}</SelectItem>)}
            </SelectContent>
          </Select>
          <p className="text-sm text-muted-foreground">Your statement or app shows it. Not sure? Choose shares.</p>
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor="accountName">Name (optional)</Label>
        <Input id="accountName" value={name} onChange={(e) => setName(e.target.value)} className="h-12" />
        <p className="text-sm text-muted-foreground">Helps if you have more than one there</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="balance">Balance ({currencySymbol(currency)})</Label>
        <Input id="balance" type="number" inputMode="decimal" step="0.01" required value={balance} onChange={(e) => setBalance(e.target.value)} className="h-12" />
      </div>
      <Button type="submit" disabled={isSaving}>
        {isSaving && <Spinner className="animate-spin" />}
        Save account
      </Button>
    </form>
  );
}
