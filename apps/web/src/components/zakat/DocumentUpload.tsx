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
import { supabase } from "@/integrations/supabase/runtimeClient";
import { ZakatFormData, formatCurrency } from "@zakatflow/core";
import { UploadedDocument } from "@zakatflow/core";
import { cn } from "@/lib/utils";
import { ExtractionReview } from "./ExtractionReview";
import { ExtractionLineItem } from "@/hooks/useDocumentParsingV2";
import { AssetAccount, AssetLineItem } from "@/types/assets";
import { extractionNotice, mapExtractionToFormData } from "@/lib/accountImportMapper";
import { Button } from "@/components/ui/button";

/** Account with line items for selection */
export interface AccountWithLineItems extends AssetAccount {
  lineItems?: AssetLineItem[];
}

interface DocumentUploadProps {
  onDataExtracted: (data: Partial<ZakatFormData>) => void;
  onDocumentAdded?: (doc: Omit<UploadedDocument, 'id' | 'uploadedAt'>) => void;
  /** Existing accounts to show for selection (filtered by context) */
  existingAccounts?: AccountWithLineItems[];
  /** All accounts (unfiltered) for "Show all" option */
  allAccounts?: AccountWithLineItems[];
  /** Called when user selects an existing account */
  onAccountSelected?: (account: AccountWithLineItems) => void;
  acceptedTypes?: string;
  label?: string;
}

type UploadStatus = "idle" | "uploading" | "processing" | "reviewing" | "success" | "error";

interface ExtractedResult {
  success: boolean;
  extractedData: Partial<ZakatFormData>;
  summary: string;
  documentDate?: string;
  institutionName?: string;
  accountName?: string;
  accountType?: string;
  accountId?: string;
  notes?: string;
  error?: string;
  lineItems?: ExtractionLineItem[];
}

interface ReviewData {
  result: ExtractedResult;
  lineItems: ExtractionLineItem[];
  file: File;
}

export function DocumentUpload({
  onDataExtracted,
  onDocumentAdded,
  existingAccounts = [],
  allAccounts = [],
  onAccountSelected,
  acceptedTypes = ".pdf,.png,.jpg,.jpeg,.webp",
  label = "Choose a statement",
}: DocumentUploadProps) {
  const [status, setStatus] = useState<UploadStatus>("idle");
  const [reviewData, setReviewData] = useState<ReviewData | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [usedAccountId, setUsedAccountId] = useState<string | null>(null);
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
    // Validate file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Please upload a file smaller than 10MB",
        variant: "destructive",
      });
      return;
    }

    // Validate file type
    const validTypes = ["application/pdf", "image/png", "image/jpeg", "image/webp"];
    if (!validTypes.includes(file.type)) {
      toast({
        title: "Invalid file type",
        description: "Please upload a PDF or image file (PNG, JPG, WebP)",
        variant: "destructive",
      });
      return;
    }

    setStatus("uploading");
    setReviewData(null);
    setLastError(null);

    try {
      const base64 = await fileToBase64(file);
      setStatus("processing");

      const documentType = getDocumentType(file.name);

      const { data, error } = await supabase.functions.invoke("parse-financial-document", {
        body: {
          documentBase64: base64,
          documentType,
          mimeType: file.type,
        },
      });

      if (error) throw new Error(error.message);
      if (data.error) throw new Error(data.error);

      console.log("[DocumentUpload] Edge Function Response:", data);

      // Prepare review data
      const lineItems = data.lineItems || [];

      setReviewData({
        result: data,
        lineItems: lineItems,
        file: file
      });
      setStatus("reviewing");

    } catch (error) {
      console.error("Document upload error:", error);
      setStatus("error");
      setLastError(error instanceof Error ? error.message : "Failed to process document");

      toast({
        title: "Processing failed",
        description: error instanceof Error ? error.message : "Failed to process document",
        variant: "destructive",
      });
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleConfirmReview = (confirmed: { institutionName: string; accountName: string; accountType: string; lineItems: ExtractionLineItem[] }) => {
    if (!reviewData) return;

    const { result, file } = reviewData;

    const extractedFields = mapExtractionToFormData(confirmed.lineItems, confirmed.accountType);

    // Update wizard form values
    onDataExtracted(extractedFields);

    // Notify parent for persistence (includes lineItems for V2 storage)
    if (onDocumentAdded) {
      onDocumentAdded({
        fileName: file.name,
        institutionName: confirmed.institutionName,
        accountName: confirmed.accountName,
        accountId: result.accountId,
        documentDate: result.documentDate,
        summary: result.summary || "Financial data extracted",
        notes: result.notes,
        extractedData: extractedFields,
        lineItems: confirmed.lineItems, // Pass confirmed line items for V2 persistence
        mimeType: file.type,
      });
    }

    // Show success state
    setStatus("success");

    toast({
      title: "Amounts added",
      description: extractionNotice(confirmed.lineItems, confirmed.accountType)
        ?? `From ${confirmed.institutionName}`,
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
            lineItems: reviewData.lineItems,
          }}
          onConfirm={handleConfirmReview}
          onCancel={handleCancelReview}
        />
      </div>
    );
  }

  const isBusy = status === "uploading" || status === "processing";
  const buttonText = status === "uploading" ? "Uploading..."
    : status === "processing" ? "Reading your statement..."
      : status === "success" ? "Choose another statement"
        : status === "error" ? "Try again"
          : label;

  const visibleAccounts = showAllAccounts ? allAccounts : existingAccounts;
  const pickAccount = (account: AccountWithLineItems) => {
    onAccountSelected?.(account);
    setUsedAccountId(account.id);
  };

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
                  disabled={usedAccountId === account.id}
                  aria-label={`Use ${account.name || "account without a name"}`}
                  onClick={() => pickAccount(account)}
                >
                  {usedAccountId === account.id ? "Added" : "Use"}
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

// Helper functions
function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(",")[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function getDocumentType(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.includes("401k") || lower.includes("401(k)")) return "401(k) statement";
  if (lower.includes("ira")) return "IRA statement";
  if (lower.includes("roth")) return "Roth IRA statement";
  if (lower.includes("brokerage") || lower.includes("invest")) return "brokerage statement";
  if (lower.includes("bank") || lower.includes("checking") || lower.includes("savings")) return "bank statement";
  if (lower.includes("crypto")) return "cryptocurrency statement";
  return "financial statement";
}
