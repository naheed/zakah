import { createContext, type Dispatch, type SetStateAction } from 'react';
import type { ZakatFormData, UploadedDocument } from '@zakatflow/core';
import type { NewStatement } from '@/lib/statements';
import type { PriceSource } from '@/lib/reportPrices';
import type { LinkRef } from '@/lib/reportLink';

export interface ZakatPersistenceContextType {
    formData: ZakatFormData;
    /** Replaces the whole form, and forgets the statements that filled in the one before it. */
    openFormData: (data: ZakatFormData) => void;
    stepIndex: number;
    updateFormData: (updates: Partial<ZakatFormData>) => void;
    setStepIndex: Dispatch<SetStateAction<number>>;
    uploadedDocuments: UploadedDocument[];
    /** Adds statements and their amounts to the calculation as it is now, and returns how many earlier ones they replace. */
    addStatements: (statements: NewStatement[]) => number;
    /** Changes only the list. The calculator also changes the amounts, see lib/statements.ts. */
    setDocuments: (docs: UploadedDocument[]) => void;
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
    /** The encrypted link that opened this report */
    reportLink?: LinkRef;
    loadCalculation: (data: ZakatFormData, id: string) => void;
    saveToLocalHistory: (currentFormData: ZakatFormData, currentId?: string) => Promise<string>;
}

export const ZakatPersistenceContext = createContext<ZakatPersistenceContextType | null>(null);

