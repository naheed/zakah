import { createContext, type Dispatch, type SetStateAction } from 'react';
import type { ZakatFormData, UploadedDocument } from '@zakatflow/core';
import type { PriceSource } from '@/lib/reportPrices';

export interface ZakatPersistenceContextType {
    formData: ZakatFormData;
    /** Replaces the whole form, and forgets the statements that filled in the one before it. */
    openFormData: (data: ZakatFormData) => void;
    stepIndex: number;
    updateFormData: (updates: Partial<ZakatFormData>) => void;
    setStepIndex: Dispatch<SetStateAction<number>>;
    uploadedDocuments: UploadedDocument[];
    /** These three only change the list. The calculator also changes the amounts, see lib/statements.ts. */
    addDocument: (doc: Omit<UploadedDocument, 'id' | 'uploadedAt'>, replacedIds?: string[]) => UploadedDocument;
    setDocuments: (docs: UploadedDocument[]) => void;
    removeDocument: (docId: string) => void;
    hasExistingSession: boolean;
    lastUpdated: Date | null;
    continueSession: () => void;
    startFresh: () => void;
    resetCalculator: () => void;
    isLoaded: boolean;
    reportReady: boolean;
    markReportReady: () => void;
    savedCalculationId?: string;
    setSavedCalculationId: Dispatch<SetStateAction<string | undefined>>;
    /** Where the open saved report gets its metal prices. Undefined means today's prices. */
    priceSource?: PriceSource;
    setPriceSource: Dispatch<SetStateAction<PriceSource | undefined>>;
    loadCalculation: (data: ZakatFormData, id: string) => void;
    saveToLocalHistory: (currentFormData: ZakatFormData, currentId?: string) => Promise<string>;
}

export const ZakatPersistenceContext = createContext<ZakatPersistenceContextType | null>(null);

