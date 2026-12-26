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

import { useState, useCallback } from 'react';
import { readStatement } from '@/lib/readStatement';
import { ZakatFormData } from '@zakatflow/core';

// V2 Line Item structure from Edge Function
export interface ExtractionLineItem {
    description: string;
    amount: number;
    inferredCategory: string;
    confidence?: number;
}

// Full response from the V2 Edge Function
export interface DocumentExtractionResult {
    success: boolean;
    // V2 granular data
    lineItems: ExtractionLineItem[];
    // Legacy aggregated data (for backward compatibility)
    extractedData: Partial<ZakatFormData>;
    // Metadata
    summary: string;
    documentDate?: string;
    institutionName?: string;
    accountName?: string;  // Account type/name
    accountId?: string;    // Last 4 digits
    accountType?: string;  // Detected account container type (RETIREMENT_401K, BROKERAGE, etc.)
    currency?: string;     // ISO code of the amounts, when the statement shows it
    notes?: string;
    error?: string;
}

export type ExtractionStatus = 'idle' | 'uploading' | 'processing' | 'success' | 'error';

export function useDocumentParsingV2() {
    const [status, setStatus] = useState<ExtractionStatus>('idle');
    const [result, setResult] = useState<DocumentExtractionResult | null>(null);
    const [error, setError] = useState<string | null>(null);

    const parseDocument = useCallback(async (file: File): Promise<DocumentExtractionResult | null> => {
        setStatus('processing');
        setResult(null);
        setError(null);
        try {
            const extractionResult = await readStatement(file);
            setStatus('success');
            setResult(extractionResult);
            return extractionResult;
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to process document');
            setStatus('error');
            return null;
        }
    }, []);

    const reset = useCallback(() => {
        setStatus('idle');
        setResult(null);
        setError(null);
    }, []);

    return {
        parseDocument,
        reset,
        status,
        result,
        error,
    };
}
