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

import { useCallback, useRef } from "react";
import { FUND_TYPES, ZakatFormData, defaultFormData } from "@zakatflow/core";
import { UploadedDocument, fieldToStepMapping } from "@zakatflow/core";
import { AmountField, addAmounts, getAmount, listAmounts, setAmount } from "@/lib/formAmounts";

const NOT_AMOUNTS: (keyof ZakatFormData)[] = ['age', 'estimatedTaxRate', 'dividendPurificationPercent'];

/** The money fields that belong to a step, with one for each type of fund. */
export function getFieldsForStep(stepId: string): AmountField[] {
  const fields = (Object.keys(fieldToStepMapping) as (keyof ZakatFormData)[]).filter(field => fieldToStepMapping[field] === stepId);
  return fields.flatMap(field =>
    field === 'investmentFunds' ? FUND_TYPES.map(type => `investmentFunds.${type}` as const)
      : typeof defaultFormData[field] === 'number' && !NOT_AMOUNTS.includes(field) ? [field as AmountField] : []
  );
}

// Hook to create a document extraction handler for a specific step
export function useDocumentExtraction(
  stepId: string,
  data: ZakatFormData,
  updateData: (updates: Partial<ZakatFormData>) => void
) {
  const stepFields = getFieldsForStep(stepId);
  
  // Use ref to avoid stale closures - always have access to latest data
  // Update ref synchronously on each render (safe pattern, no useEffect needed)
  const dataRef = useRef(data);
  dataRef.current = data;

  const handleDataExtracted = useCallback((extractedData: Partial<ZakatFormData>) => {
    const amounts: Partial<ZakatFormData> = {};
    for (const [field, value] of listAmounts(extractedData)) {
      if (value > 0 && stepFields.includes(field)) Object.assign(amounts, setAmount(amounts, field, value));
    }
    const updates = addAmounts(dataRef.current, amounts);
    
    if (Object.keys(updates).length > 0) {
      updateData(updates);
    }
  }, [stepFields, updateData]);

  return { handleDataExtracted, stepFields };
}

// Get document contributions for a field from all documents
export function getDocumentContributionsForField(
  documents: UploadedDocument[],
  fieldName: AmountField
): Array<{
  documentId: string;
  documentName: string;
  institutionName: string;
  amount: number;
}> {
  return documents
    .filter(doc => getAmount(doc.extractedData, fieldName) > 0)
    .map(doc => ({
      documentId: doc.id,
      documentName: doc.fileName,
      institutionName: doc.institutionName,
      amount: getAmount(doc.extractedData, fieldName),
    }));
}

// Standard props that all asset steps receive
export interface AssetStepProps {
  data: ZakatFormData;
  updateData: (updates: Partial<ZakatFormData>) => void;
  uploadedDocuments: UploadedDocument[];
  onDocumentAdded: (doc: Omit<UploadedDocument, 'id' | 'uploadedAt'>) => void;
  onRemoveDocument: (id: string) => void;
  questionNumber?: number;
}
