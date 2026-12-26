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

import { useState, useRef, useCallback } from "react";
import { SpinnerGap } from "@phosphor-icons/react";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency } from "@zakatflow/core";
import { readStatement } from "@/lib/readStatement";
import type { NewStatement } from "@/lib/statements";
import { cn } from "@/lib/utils";
import { ExtractionReview, type ReviewedStatement } from "./ExtractionReview";
import type { DocumentExtractionResult } from "@/hooks/useDocumentParsingV2";
import { AssetAccount, AssetLineItem } from "@/types/assets";
import { extractionNotice, mapExtractionToFormData } from "@/lib/accountImportMapper";
import { Button } from "@/components/ui/button";

/** Account with line items for selection */
export interface AccountWithLineItems extends AssetAccount {
  lineItems?: AssetLineItem[];
}

interface DocumentUploadProps {
  /** Fills in the amounts. Returns whether they took the place of an earlier statement. */
  onDocumentAdded: (doc: NewStatement) => boolean;
  /** Existing accounts to show for selection (filtered by context) */
  existingAccounts?: AccountWithLineItems[];
  /** All accounts (unfiltered) for "Show all" option */
  allAccounts?: AccountWithLineItems[];
  /** Called when user selects an existing account */
  onAccountSelected?: (account: AccountWithLineItems) => void;
  /** Whether the amounts of a saved account are already filled in */
  isAccountUsed?: (account: AccountWithLineItems) => boolean;
  acceptedTypes?: string;
  label?: string;
}

type UploadStatus = "idle" | "processing" | "reviewing" | "success" | "error";

interface ReviewData {
  result: DocumentExtractionResult;
  file: File;
}

export function DocumentUpload({
  onDocumentAdded,
  existingAccounts = [],
  allAccounts = [],
  onAccountSelected,
  isAccountUsed = () => false,
  acceptedTypes = ".pdf,.png,.jpg,.jpeg,.webp",
  label = "Choose a statement",
}: DocumentUploadProps) {
  const [status, setStatus] = useState<UploadStatus>("idle");
  const [reviewData, setReviewData] = useState<ReviewData | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showAllAccounts, setShowAllAccounts] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      processFile(files[0]);
    }
  }, []);

  const processFile = async (file: File) => {
    setStatus("processing");
    setReviewData(null);
    setLastError(null);

    try {
      setReviewData({ result: await readStatement(file), file });
      setStatus("reviewing");
    } catch (error) {
      setStatus("error");
      setLastError(error instanceof Error ? error.message : "Failed to process document");
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleConfirmReview = (confirmed: ReviewedStatement) => {
    if (!reviewData) return;
    const { result, file } = reviewData;

    const replaced = onDocumentAdded({
      ...confirmed,
      fileName: file.name,
      accountId: result.accountId,
      summary: result.summary || "Financial data extracted",
      notes: result.notes,
      extractedData: mapExtractionToFormData(confirmed.lineItems, confirmed.accountType),
      mimeType: file.type,
    });

    setStatus("success");
    toast({
      title: replaced ? "Amounts updated" : "Amounts added",
      description: [
        replaced ? `They replace what we read from ${confirmed.institutionName} before.` : `From ${confirmed.institutionName}.`,
        extractionNotice(confirmed.lineItems, confirmed.accountType),
      ].filter(Boolean).join(" "),
    });
  };

  const handleCancelReview = () => {
    setStatus("idle");
    setReviewData(null);
  };

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    processFile(file);
  };

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  // Show review UI when we have data to review
  if (status === "reviewing" && reviewData) {
    return (
      <div className="space-y-3">
        <ExtractionReview
          initialData={{
            institutionName: reviewData.result.institutionName || reviewData.file.name.replace(/\.[^/.]+$/, ''),
            accountName: reviewData.result.accountName || reviewData.file.name.replace(/\.[^/.]+$/, ''),
            accountType: reviewData.result.accountType || 'OTHER',
            documentDate: reviewData.result.documentDate,
            lineItems: reviewData.result.lineItems,
          }}
          onConfirm={handleConfirmReview}
          onCancel={handleCancelReview}
        />
      </div>
    );
  }

  const isBusy = status === "processing";
  const buttonText = isBusy ? "Reading your statement..."
      : status === "success" ? "Choose another statement"
        : status === "error" ? "Try again"
          : label;

  const visibleAccounts = showAllAccounts ? allAccounts : existingAccounts;

  return (
    <div className="space-y-6">
      {allAccounts.length > 0 && (
        <div>
          <p className="font-semibold text-foreground">Your saved accounts</p>
          <ul>
            {visibleAccounts.map(account => (
              <li key={account.id} className="flex min-h-14 items-center justify-between gap-4 border-b border-border py-3">
                <div>
                  <p className="text-foreground">{account.name || "Account without a name"}</p>
                  <p className="text-sm text-muted-foreground">{formatCurrency(account.balance || 0)}</p>
                </div>
                <Button
                  variant="link"
                  className="px-0 font-normal underline"
                  disabled={isAccountUsed(account)}
                  aria-label={`Use ${account.name || "account without a name"}`}
                  onClick={() => onAccountSelected?.(account)}
                >
                  {isAccountUsed(account) ? "Added" : "Use"}
                </Button>
              </li>
            ))}
          </ul>
          {!showAllAccounts && allAccounts.length > existingAccounts.length && (
            <Button variant="link" className="px-0 font-normal underline" onClick={() => setShowAllAccounts(true)}>
              Show all {allAccounts.length} accounts
            </Button>
          )}
        </div>
      )}

      <div
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn("space-y-3 rounded-lg border border-dashed p-6 text-center", isDragging ? "border-primary bg-primary/5" : "border-input")}
      >
        <input ref={fileInputRef} type="file" accept={acceptedTypes} onChange={handleFileSelect} className="hidden" aria-label={label} />
        <Button variant="outline" className="h-12" onClick={handleClick} disabled={isBusy}>
          {isBusy && <SpinnerGap className="animate-spin" />}
          {buttonText}
        </Button>
        <p className="text-sm text-muted-foreground">
          PDF, PNG, JPG or WebP. AI reads the amounts, and you check them before we add them.
        </p>
        {status === "error" && lastError && <p role="alert" className="text-destructive">{lastError}</p>}
      </div>
    </div>
  );
}
