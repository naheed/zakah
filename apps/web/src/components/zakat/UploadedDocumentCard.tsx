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

import { useCurrency } from "@/hooks/useCurrency";
import { currencySymbol } from "@/lib/region";
import { CheckCircle, Trash, CaretDown, CaretUp } from "@phosphor-icons/react";
import { useState } from "react";
import { listAmounts } from "@/lib/formAmounts";
import { getFieldsForStep } from "@/hooks/useDocumentExtraction";
import { UploadedDocument, fieldDisplayNames } from "@zakatflow/core";
import { Button } from "@/components/ui/button";

interface UploadedDocumentCardProps {
  document: UploadedDocument;
  onRemove?: (id: string) => void;
  showOnlyStepFields?: string; // If provided, only show fields for this step
  compact?: boolean;
}

export function UploadedDocumentCard({
  document,
  onRemove,
  showOnlyStepFields,
  compact = false,
}: UploadedDocumentCardProps) {
  const [isExpanded, setIsExpanded] = useState(!compact);

  const currency = useCurrency();

  // Filter extracted data to show only relevant fields
  const displayData = listAmounts(document.extractedData).filter(([field]) =>
    !showOnlyStepFields || getFieldsForStep(showOnlyStepFields).includes(field)
  );

  if (displayData.length === 0 && showOnlyStepFields) {
    return null; // Don't render if no relevant fields for this step
  }

  const symbol = currencySymbol(currency);
  const totalValue = displayData.reduce((sum, [, value]) => sum + value, 0);

  return (
    <div className="bg-chart-1/10 border border-chart-1/30 rounded-lg overflow-hidden">
      {/* Header - always visible */}
      <div
        className={`p-4 ${compact ? "cursor-pointer" : ""}`}
        onClick={() => compact && setIsExpanded(!isExpanded)}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2 flex-1">
            <CheckCircle className="w-4 h-4 text-chart-1 mt-0.5 shrink-0" weight="fill" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-foreground truncate">
                {document.institutionName || document.fileName || "Statement"}
              </p>
              {(document.accountName || document.accountId) && (
                <p className="text-sm text-muted-foreground font-semibold mt-0.5">
                  {[
                    document.accountName,
                    document.accountId ? `(...${document.accountId})` : null
                  ].filter(Boolean).join(" ")}
                </p>
              )}
              {!compact && (
                <p className="text-sm text-muted-foreground line-clamp-2">
                  {document.summary}
                </p>
              )}
              {document.documentDate && (
                <p className="text-sm text-muted-foreground mt-1">
                  Statement date: {document.documentDate}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {compact && (
              <span className="text-sm font-semibold text-chart-1">
                {symbol}{totalValue.toLocaleString()}
              </span>
            )}
            {compact && (
              <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
                {isExpanded ? (
                  <CaretUp className="w-4 h-4" weight="bold" />
                ) : (
                  <CaretDown className="w-4 h-4" weight="bold" />
                )}
              </Button>
            )}
            {onRemove && (
              <Button
                variant="ghost"
                size="sm"
                aria-label={`Remove ${document.institutionName || document.fileName || "statement"} and its amounts`}
                className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove(document.id);
                }}
              >
                <Trash className="w-3.5 h-3.5" weight="bold" />
              </Button>
            )}
          </div>
        </div>

        {/* Notes */}
        {!compact && document.notes && (
          <p className="text-sm text-muted-foreground mt-2 italic">
            Note: {document.notes}
          </p>
        )}
      </div>

      {/* Extracted values - collapsible in compact mode */}
      {(isExpanded || !compact) && displayData.length > 0 && (
        <div className="px-4 pb-4 pt-0">
          <div className="pt-2 border-t border-chart-1/20">
            <p className="text-sm text-muted-foreground mb-2">
              Values from this document:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {displayData.map(([key, value]) => (
                <span
                  key={key}
                  className="text-sm bg-chart-1/20 text-chart-1 px-2 py-1 rounded"
                >
                  {fieldDisplayNames[key] || key}: {symbol}{value.toLocaleString()}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
