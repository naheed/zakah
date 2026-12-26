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

import { type AmountField, getAmount, listAmounts } from '@/lib/formAmounts';
import { ReactNode, useCallback, useState, useEffect } from "react";
import { ZakatFormData } from "@zakatflow/core";
import { StepContent } from "@/content/steps";
import { QuestionLayout } from "./QuestionLayout";
import { DocumentUpload, AccountWithLineItems } from "./DocumentUpload";
import { StepDocumentsDisplay } from "./DocumentsManager";
import { isUK } from "@/lib/region";
import { UploadedDocument } from "@zakatflow/core";
import { getFieldsForStep } from "@/hooks/useDocumentExtraction";
import { type NewStatement, isSameAccount } from "@/lib/statements";
import { useAssetPersistence, inferAccountTypeFromStep } from "@/hooks/useAssetPersistence";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { getTopic, getTopicFields, getTopicText, TOPICS } from "@/lib/topics";
import { QuestionContext, filterRelevantAccounts, mapLineItemsToFormData, savedAccountNotice } from "@/lib/accountImportMapper";

interface AssetStepWrapperProps {
  content: StepContent;
  stepId: string;
  data: ZakatFormData;
  updateData: (updates: Partial<ZakatFormData>) => void;
  uploadedDocuments: UploadedDocument[];
  onDocumentAdded: (doc: NewStatement) => boolean;
  onRemoveDocument: (id: string) => void;
  showUpload?: boolean;
  uploadLabel?: string;
  householdReminder?: string;
  children: ReactNode;
}

export function AssetStepWrapper({
  content,
  stepId,
  data,
  updateData,
  uploadedDocuments,
  onDocumentAdded,
  onRemoveDocument,
  showUpload = true,
  uploadLabel = "Choose a statement",
  householdReminder,
  children,
}: AssetStepWrapperProps) {
  const [amountsElsewhere, setAmountsElsewhere] = useState<Partial<ZakatFormData>>({});
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const topic = getTopic(stepId === 'debt-owed' ? 'debt-owed-to-you' : stepId);
  const { persistExtraction, fetchAccountsWithItems } = useAssetPersistence();
  const { user } = useAuth();
  const { toast } = useToast();
  // Saved accounts are in dollars, so they are neither offered nor added to for the UK
  const usesSavedAccounts = !!user && !isUK(data);

  // State for existing accounts
  const [existingAccounts, setExistingAccounts] = useState<AccountWithLineItems[]>([]);
  const [allAccounts, setAllAccounts] = useState<AccountWithLineItems[]>([]);

  // Map stepId to question context for filtering
  const getContextForStep = (stepId: string): QuestionContext => {
    const mapping: Record<string, QuestionContext> = {
      'liquid-assets': 'liquid-assets',
      'investments': 'investments',
      'retirement': 'retirement',
      'crypto': 'crypto',
      'precious-metals': 'precious-metals',
      'real-estate': 'real-estate',
      'business': 'business',
      'trusts': 'trusts',
      'liabilities': 'debts',
    };
    return mapping[stepId] || 'liquid-assets';
  };

  // Fetch and filter accounts for this step
  useEffect(() => {
    if (!usesSavedAccounts) {
      setExistingAccounts([]);
      setAllAccounts([]);
      return;
    }

    const loadAccounts = async () => {
      try {
        const accountsWithItems = await fetchAccountsWithItems();

        // Filter by context and recency (6 months)
        const context = getContextForStep(stepId);
        const filtered = filterRelevantAccounts(accountsWithItems, context, 6);
        setExistingAccounts(filtered);

        // Also store all recent accounts (for "Show all" toggle)
        const cutoffDate = new Date();
        cutoffDate.setMonth(cutoffDate.getMonth() - 6);
        const allRecent = accountsWithItems.filter(a => {
          const date = new Date(a.updated_at || a.created_at || 0);
          return date >= cutoffDate;
        });
        setAllAccounts(allRecent);
      } catch (err) {
        console.error('Error loading accounts for step:', err);
        setExistingAccounts([]);
        setAllAccounts([]);
      }
    };

    loadAccounts();
  }, [usesSavedAccounts, stepId, fetchAccountsWithItems]);

  const addStatement = useCallback((doc: NewStatement) => {
    const ownFields = getFieldsForStep(stepId);
    setAmountsElsewhere(Object.fromEntries(Object.entries(doc.extractedData).filter(([field]) => !ownFields.includes(field as AmountField))));
    return onDocumentAdded(doc);
  }, [onDocumentAdded, stepId]);

  const handleAccountSelected = useCallback((account: AccountWithLineItems) => {
    if (!account.lineItems || account.lineItems.length === 0) {
      toast({
        title: 'No data to import',
        description: 'This account has no line items to import',
        variant: 'destructive',
      });
      return;
    }

    const replaced = addStatement({
      ...toStatementAccount(account),
      fileName: account.name,
      documentDate: account.statement_date,
      summary: '',
      extractedData: mapLineItemsToFormData(account.lineItems, account.type),
      mimeType: '',
    });

    toast({
      title: replaced ? 'Amounts updated' : 'Amounts added',
      description: [
        replaced ? `They replace what we had from ${account.name}.` : `From ${account.name}.`,
        savedAccountNotice(account.lineItems, account.type),
      ].filter(Boolean).join(' '),
    });
  }, [addStatement, toast]);

  // A signed-in person's statements are also saved to their accounts
  const saveToAccounts = useCallback(async (doc: NewStatement) => {
    // If user is logged in, persist to V2 tables
    if (usesSavedAccounts && doc.institutionName) {
      try {
        // Use granular line items if available (from Review UI), otherwise fallback to legacy conversion
        let lineItems: { description: string; amount: number; inferredCategory: string; confidence: number }[] = [];

        if (doc.lineItems && doc.lineItems.length > 0) {
          lineItems = doc.lineItems.map(item => ({
            description: item.description,
            amount: item.amount,
            inferredCategory: item.inferredCategory,
            confidence: item.confidence ?? 1.0,
          }));
        } else {
          // Legacy fallback
          lineItems = listAmounts(doc.extractedData)
            .filter(([, value]) => value > 0)
            .map(([field, value]) => ({
              description: field,
              amount: value,
              inferredCategory: mapLegacyFieldToCategory(field),
              confidence: 0.9,
            }));
        }

        if (lineItems.length > 0) {
          const result = await persistExtraction(
            doc.institutionName,
            doc.documentDate,
            lineItems,
            stepId,
            doc.accountName,
            doc.accountId,
            doc.accountType
          );

          if (result.success && !result.skipped) {
            toast({
              title: "Saved to your accounts",
              description: `${doc.institutionName} data saved`,
            });
          }
          // If skipped, no toast - duplicate was silently ignored
        }
      } catch (err) {
        console.error('Error persisting to V2:', err);
        // Don't show error to user - V2 persistence is silent enhancement
      }
    }
  }, [usesSavedAccounts, persistExtraction, stepId, toast]);

  const handleDocumentAdded = (doc: NewStatement) => {
    void saveToAccounts(doc);
    return addStatement(doc);
  };

  const otherPages = TOPICS
    .filter(other => other !== topic && getTopicFields(other).some(field => getAmount(amountsElsewhere, field) > 0))
    .map(other => getTopicText(other, data).label);

  return (
    <QuestionLayout title={topic ? getTopicText(topic, data).label : "What you owe"} stepId={topic?.id ?? stepId} content={content} data={data} updateData={updateData}>
      {data.isHousehold && householdReminder && <p>{householdReminder}</p>}

      {children}

      <StepDocumentsDisplay documents={uploadedDocuments} stepId={stepId} onRemoveDocument={onRemoveDocument} />

      {otherPages.length > 0 && (
        <p role="status">There were also amounts for {otherPages.join(" and ")}. We added them there.</p>
      )}

      {showUpload && !isUploadOpen && (
        <Button variant="link" className="h-auto p-0 font-normal underline" onClick={() => setIsUploadOpen(true)}>
          {allAccounts.length > 0 ? "Read these from a statement or a saved account" : "Read these from a statement"}
        </Button>
      )}
      {showUpload && isUploadOpen && (
        <DocumentUpload
          onDocumentAdded={handleDocumentAdded}
          existingAccounts={existingAccounts}
          allAccounts={allAccounts}
          onAccountSelected={handleAccountSelected}
          isAccountUsed={account => uploadedDocuments.some(doc => isSameAccount(doc, toStatementAccount(account)))}
          label={uploadLabel}
        />
      )}
    </QuestionLayout>
  );
}

const toStatementAccount = ({ institution_name, name, mask, type }: AccountWithLineItems) =>
  ({ institutionName: institution_name, accountName: name, accountId: mask || undefined, accountType: type });

// Map legacy form field names to V2 category format
function mapLegacyFieldToCategory(field: string): string {
  const mapping: Record<string, string> = {
    // Liquid
    checkingAccounts: 'CASH_CHECKING',
    savingsAccounts: 'CASH_SAVINGS',
    cashOnHand: 'CASH_SAVINGS',
    digitalWallets: 'CASH_SAVINGS',
    foreignCurrency: 'CASH_SAVINGS',
    interestEarned: 'INCOME_INTEREST',
    // Investments
    activeInvestments: 'INVESTMENT_EQUITY',
    passiveInvestmentsValue: 'INVESTMENT_EQUITY',
    'investmentFunds.fixed_income': 'INVESTMENT_BOND',
    dividends: 'INCOME_DIVIDEND',
    // Retirement
    rothIRAContributions: 'RETIREMENT_ROTH',
    rothIRAEarnings: 'RETIREMENT_ROTH',
    traditionalIRABalance: 'RETIREMENT_IRA',
    fourOhOneKVestedBalance: 'RETIREMENT_401K',
    hsaBalance: 'CASH_SAVINGS',
    // Crypto
    cryptoCurrency: 'CRYPTO',
    cryptoTrading: 'CRYPTO',
    stakedAssets: 'CRYPTO',
    stakedRewardsVested: 'CRYPTO',
    liquidityPoolValue: 'CRYPTO',
    // Metals
    goldValue: 'COMMODITY_GOLD',
    silverValue: 'COMMODITY_SILVER',
    // Liabilities
    creditCardBalance: 'LIABILITY_CREDIT_CARD',
    monthlyLivingExpenses: 'EXPENSE_UTILITY',
    insuranceExpenses: 'EXPENSE_INSURANCE',
    monthlyMortgage: 'LIABILITY_LOAN',
    studentLoansDue: 'LIABILITY_LOAN',
  };
  return mapping[field] || 'OTHER';
}

