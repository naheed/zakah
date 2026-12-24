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
import { ZakatFormData, defaultFormData } from "@zakatflow/core";
import { UploadedDocument, fieldToStepMapping } from "@zakatflow/core";

const NOT_AMOUNTS: (keyof ZakatFormData)[] = ['age', 'estimatedTaxRate', 'dividendPurificationPercent'];

/** The money fields that belong to a step. */
export function getFieldsForStep(stepId: string): (keyof ZakatFormData)[] {
  return (Object.keys(fieldToStepMapping) as (keyof ZakatFormData)[]).filter(field =>
    fieldToStepMapping[field] === stepId
    && typeof defaultFormData[field] === 'number'
    && !NOT_AMOUNTS.includes(field)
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
    const updates: Partial<ZakatFormData> = {};
    const currentData = dataRef.current;
    
    for (const field of stepFields) {
      const extractedValue = extractedData[field];
      if (typeof extractedValue === 'number' && extractedValue > 0) {
        const currentValue = (currentData[field] as number) || 0;
        (updates as Record<string, number>)[field] = currentValue + extractedValue;
      }
    }
    
    if (Object.keys(updates).length > 0) {
      updateData(updates);
    }
  }, [stepFields, updateData]);

  return { handleDataExtracted, stepFields };
}

// Get document contributions for a field from all documents
export function getDocumentContributionsForField(
  documents: UploadedDocument[],
  fieldName: keyof ZakatFormData
): Array<{
  documentId: string;
  documentName: string;
  institutionName: string;
  amount: number;
}> {
  return documents
    .filter(doc => {
      const value = doc.extractedData[fieldName];
      return typeof value === 'number' && value > 0;
    })
    .map(doc => ({
      documentId: doc.id,
      documentName: doc.fileName,
      institutionName: doc.institutionName,
      amount: doc.extractedData[fieldName] as number,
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
