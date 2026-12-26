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

import { useCallback, useRef, useState } from "react";
import { FUND_TYPES, ZakatFormData, defaultFormData } from "@zakatflow/core";
import { UploadedDocument, fieldToStepMapping } from "@zakatflow/core";
import { getCategoryFlags } from "@/lib/categoryFlags";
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

const ALL_FIELDS = [...new Set(Object.values(fieldToStepMapping))].flatMap(getFieldsForStep);

/**
 * Adds the amounts read from a statement to the form. A statement can hold more than its page asks
 * for, such as cash in a brokerage account. Those amounts go to their own pages, which are turned on.
 */
export function useDocumentExtraction(
  stepId: string,
  data: ZakatFormData,
  updateData: (updates: Partial<ZakatFormData>) => void
) {
  const stepFields = getFieldsForStep(stepId);
  const [amountsElsewhere, setAmountsElsewhere] = useState<Partial<ZakatFormData>>({});
  // The reading takes a while, and the form can change in the meantime
  const dataRef = useRef(data);
  dataRef.current = data;

  const handleDataExtracted = useCallback((extractedData: Partial<ZakatFormData>) => {
    const amounts: Partial<ZakatFormData> = {};
    const elsewhere: Partial<ZakatFormData> = {};
    for (const [field, value] of listAmounts(extractedData)) {
      if (value <= 0 || !ALL_FIELDS.includes(field)) continue;
      Object.assign(amounts, setAmount(amounts, field, value));
      if (!stepFields.includes(field)) Object.assign(elsewhere, setAmount(elsewhere, field, value));
    }
    const updates = addAmounts(dataRef.current, amounts);
    if (Object.keys(updates).length > 0) updateData({ ...updates, ...getCategoryFlags(amounts) });
    setAmountsElsewhere(elsewhere);
  }, [stepFields, updateData]);

  return { handleDataExtracted, amountsElsewhere };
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
}
