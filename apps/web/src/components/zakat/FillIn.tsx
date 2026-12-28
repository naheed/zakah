/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { formatCurrency, type UploadedDocument, type ZakatFormData } from "@zakatflow/core";
import { PlaidMethod } from "@/components/assets/add/PlaidMethod";
import { Button } from "@/components/ui/button";
import { type AccountWithItems, useAssetPersistence } from "@/hooks/useAssetPersistence";
import { useAuth } from "@/hooks/useAuth";
import { type AssetStepProps, getFieldsForStep } from "@/hooks/useDocumentExtraction";
import { AnalyticsEvents, trackEvent } from "@/lib/analytics";
import { type QuestionContext, extractionNotice, filterRelevantAccounts, mapLineItemsToFormData, savedAccountNotice } from "@/lib/accountImportMapper";
import { getAmount, listAmounts } from "@/lib/formAmounts";
import { getCurrencyName } from "@/lib/donationCurrency";
import { hasLinkedBanks } from "@/lib/region";
import { type NewStatement, describeAmounts, isSameAccount } from "@/lib/statements";
import { StatementReader } from "./StatementReader";

/** Older balances are not offered. */
const MAX_AGE_MONTHS = 6;
const CONTEXTS: Record<string, QuestionContext> = { liabilities: "debts" };

const toAccount = ({ institution_name, name, mask, type }: AccountWithItems) =>
  ({ institutionName: institution_name, accountName: name, accountId: mask || undefined, accountType: type });

interface FillInProps extends Pick<AssetStepProps, "data" | "uploadedDocuments" | "onStatementsAdded" | "onRemoveDocument"> {
  /** The page it is on. Left out where every amount belongs. */
  stepId?: string;
  openLabel: string;
  uploadLabel?: string;
}

/** The ways to fill in amounts without typing: a statement, a bank, or an account saved before. */
export function FillIn({ data, uploadedDocuments, onStatementsAdded, onRemoveDocument, stepId, openLabel, uploadLabel = "Choose statements" }: FillInProps) {
  const { user } = useAuth();
  const { saveStatement, fetchAccountsWithItems } = useAssetPersistence();
  const [isOpen, setIsOpen] = useState(false);
  const [accounts, setAccounts] = useState<AccountWithItems[]>([]);
  const [showAll, setShowAll] = useState(false);
  const [message, setMessage] = useState("");
  const canLink = hasLinkedBanks(data);

  useEffect(() => {
    if (user && isOpen) void fetchAccountsWithItems().then(setAccounts);
  }, [user, isOpen, fetchAccountsWithItems]);

  const recent = useMemo(() => {
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - MAX_AGE_MONTHS);
    return accounts.filter(account => new Date(account.updated_at || account.created_at || 0) >= cutoff);
  }, [accounts]);
  const usable = useMemo(() => recent.filter(({ currency }) => currency === data.currency), [recent, data.currency]);
  const others = [...new Set(recent.flatMap(({ currency }) => currency && currency !== data.currency ? getCurrencyName(currency) : []))];
  const relevant = useMemo(
    () => stepId ? filterRelevantAccounts(usable, CONTEXTS[stepId] ?? stepId as QuestionContext, MAX_AGE_MONTHS) : usable, [usable, stepId]);
  const offered = showAll ? usable : relevant;

  const add = (statements: NewStatement[], notice?: string) => {
    const replaced = onStatementsAdded(statements);
    const added = describeAmounts(statements.map(({ extractedData }) => extractedData), data);
    setMessage([
      added ? `Added ${added}.` : "There were no amounts to add.",
      replaced > 0 && "This replaces what we had from the same account.",
      notice,
    ].filter(Boolean).join(" "));
  };

  /** Only which way was used, and never the bank, the account or an amount */
  const trackSource = (source: "statement" | "plaid" | "saved_account") => trackEvent("FillIn", AnalyticsEvents.FILL_IN.SOURCE, source);

  const addAndSave = async (statements: NewStatement[], method?: "PLAID_API") => {
    trackSource(method ? "plaid" : "statement");
    // A linked bank can hold accounts in other currencies. They are saved, but not added.
    const usableNow = statements.filter(({ currency }) => currency === data.currency);
    const left = statements.filter((statement) => !usableNow.includes(statement));
    const notices = new Set(usableNow.map(({ lineItems, accountType }) => extractionNotice(lineItems ?? [], data.currency, accountType)));
    if (left.length > 0) {
      const names = left.map(({ accountName, institutionName }) => accountName || institutionName || "an account without a name");
      const currencies = [...new Set(left.map(({ currency }) => getCurrencyName(currency)))];
      notices.add(`We left out ${names.join(" and ")}, in ${currencies.join(" and ")}, because we don't convert amounts.`);
    }
    add(usableNow, [...notices].filter(Boolean).join(" "));
    if (!user) return;
    // One at a time, because the first one can create the portfolio. The amounts are already in the
    // calculator, so a failure to save them for next time does not interrupt the person.
    for (const statement of statements) await saveStatement(statement, method);
  };

  const pickAccount = (account: AccountWithItems) => {
    trackSource("saved_account");
    add([{
      ...toAccount(account),
      fileName: account.name,
      documentDate: account.statement_date,
      summary: "",
      mimeType: "",
      currency: data.currency,
      extractedData: mapLineItemsToFormData(account.lineItems, account.type),
    }], savedAccountNotice(account.lineItems, data.currency, account.type));
  };

  return (
    <section aria-label="Fill in amounts" className="space-y-6">
      <Sources documents={uploadedDocuments} stepId={stepId} currency={data.currency} onRemove={(id) => { onRemoveDocument(id); setMessage(""); }} />
      {message && <p role="status">{message}</p>}

      <Button variant="link" className="h-auto whitespace-normal p-0 text-left font-normal underline" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
        {isOpen ? "Close" : openLabel}
      </Button>

      {isOpen && (
        <div className="space-y-6">
          {usable.length > 0 && (
            <div>
              <p className="font-semibold text-foreground">Your saved accounts</p>
              <ul>
                {offered.map(account => {
                  const isUsed = uploadedDocuments.some(doc => isSameAccount(doc, toAccount(account)));
                  return (
                    <li key={account.id} className="flex min-h-14 items-center justify-between gap-4 border-b border-border py-3">
                      <div>
                        <p className="text-foreground">{account.name || "Account without a name"}</p>
                        <p className="text-sm text-muted-foreground">{formatCurrency(account.balance || 0, account.currency)}</p>
                      </div>
                      <Button variant="link" className="px-0 font-normal underline" disabled={isUsed} aria-label={`Use ${account.name || "account without a name"}`} onClick={() => pickAccount(account)}>
                        {isUsed ? "Added" : "Use"}
                      </Button>
                    </li>
                  );
                })}
              </ul>
              {!showAll && usable.length > relevant.length && (
                <Button variant="link" className="px-0 font-normal underline" onClick={() => setShowAll(true)}>Show all {usable.length} accounts</Button>
              )}
            </div>
          )}

          {others.length > 0 && (
            <p className="text-muted-foreground">Your saved accounts in {others.join(" and ")} are not listed, because we don't convert amounts.</p>
          )}

          <StatementReader label={uploadLabel} currency={data.currency} onAdd={statement => void addAndSave([statement])} />

          {canLink && (user ? (
            <PlaidMethod kind={KIND_OF_PAGE[stepId ?? ""]} onLinked={statements => addAndSave(statements, "PLAID_API")} />
          ) : (
            <p className="text-muted-foreground">
              To link a bank instead, <Link to="/auth" className="text-primary underline underline-offset-4 hover:no-underline">sign in</Link>. Your amounts stay here.
            </p>
          ))}
        </div>
      )}
    </section>
  );
}

const KIND_OF_PAGE: Record<string, "bank" | "investments" | undefined> = {
  "liquid-assets": "bank", liabilities: "bank", investments: "investments", retirement: "investments", crypto: "investments",
};

/** The statements that filled in amounts on this page, each with its share of the page. */
function Sources({ documents, stepId, currency, onRemove }: {
  documents: UploadedDocument[];
  stepId?: string;
  currency: ZakatFormData["currency"];
  onRemove: (id: string) => void;
}) {
  const totalOf = (doc: UploadedDocument) => stepId
    ? getFieldsForStep(stepId).reduce((sum, field) => sum + getAmount(doc.extractedData, field), 0)
    : listAmounts(doc.extractedData).reduce((sum, [, value]) => sum + value, 0);
  const shown = documents.filter(doc => totalOf(doc) > 0);
  if (shown.length === 0) return null;
  return (
    <ul>
      {shown.map(doc => {
        const name = doc.institutionName || doc.fileName || "Statement";
        return (
          <li key={doc.id} className="flex min-h-14 items-center justify-between gap-4 border-b border-border py-3">
            <span className="min-w-0">
              <span className="block break-words text-foreground">{name}</span>
              <span className="block text-sm text-muted-foreground">
                {[formatCurrency(totalOf(doc), currency), doc.accountName, doc.accountId && `ending in ${doc.accountId}`].filter(Boolean).join(" · ")}
              </span>
            </span>
            <Button variant="link" className="px-0 font-normal underline" aria-label={`Remove ${name} and its amounts`} onClick={() => onRemove(doc.id)}>Remove</Button>
          </li>
        );
      })}
    </ul>
  );
}
