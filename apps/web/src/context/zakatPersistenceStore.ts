import { createContext, type Dispatch, type SetStateAction } from 'react';
import type { ZakatFormData, UploadedDocument } from '@zakatflow/core';

export interface ZakatPersistenceContextType {
    formData: ZakatFormData;
    setFormData: Dispatch<SetStateAction<ZakatFormData>>;
    stepIndex: number;
    updateFormData: (updates: Partial<ZakatFormData>) => void;
    setStepIndex: Dispatch<SetStateAction<number>>;
    uploadedDocuments: UploadedDocument[];
    addDocument: (doc: Omit<UploadedDocument, 'id' | 'uploadedAt'>) => UploadedDocument;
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
    loadCalculation: (data: ZakatFormData, id: string) => void;
    saveToLocalHistory: (currentFormData: ZakatFormData, currentId?: string) => Promise<string>;
}

export const ZakatPersistenceContext = createContext<ZakatPersistenceContextType | null>(null);

