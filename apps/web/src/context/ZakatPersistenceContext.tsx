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

import React, { useContext, useState, useEffect, useLayoutEffect, useCallback, useRef, ReactNode } from 'react';
import { ZakatFormData, defaultFormData } from '@zakatflow/core';
import { UploadedDocument, sanitizeDocumentForStorage } from '@zakatflow/core';
import { encryptData, decryptData, isVaultEncrypted, shouldUpgradeToVault, reEncryptWithVault } from '@/lib/unifiedEncryption';
import { isSessionEncrypted, deobfuscateLegacy } from '@/lib/sessionEncryption';
import { applyFormUpdates } from '@/lib/formUpdates';
import { addStatements as addStatementsTo, type NewStatement } from '@/lib/statements';
import { getActiveSteps, getNearestStepIndex, getResultsStepIndex } from '@/lib/wizardSteps';
import type { PriceSource } from '@/lib/reportPrices';
import { ZakatPersistenceContext } from './zakatPersistenceStore';

const STORAGE_KEY = 'zakat-calculator-data';
const HISTORY_STORAGE_KEY = 'zakat-guest-history';
// UUID removed in favor of crypto.randomUUID()

interface PersistedData {
    formData: ZakatFormData;
    stepIndex: number;
    /** Missing in data saved before the steps were reordered, when stepIndex meant other steps. */
    stepId?: string;
    lastUpdated: string;
    uploadedDocuments: UploadedDocument[];
    reportReady?: boolean;
    savedCalculationId?: string;
    priceSource?: PriceSource;
}

export function ZakatPersistenceProvider({ children }: { children: ReactNode }) {
    const [formData, setFormData] = useState<ZakatFormData>(defaultFormData);
    const [stepIndex, setStepIndex] = useState(0);
    const [uploadedDocuments, setUploadedDocuments] = useState<UploadedDocument[]>([]);
    const [reportReady, setReportReady] = useState(false);
    const [hasExistingSession, setHasExistingSession] = useState(false);
    const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
    const [isLoaded, setIsLoaded] = useState(false);
    const [sessionDismissed, setSessionDismissed] = useState(false);
    const [savedCalculationId, setSavedCalculationId] = useState<string | undefined>();
    const [priceSource, setPriceSource] = useState<PriceSource | undefined>();

    // Load from localStorage on mount (async due to encryption)
    useEffect(() => {
        async function loadData() {
            try {

                // 0. Intercept Deep Link (Report Mode) - Priority 1
                // This ensures we bypass "Welcome Back" logic if a report is being loaded
                const searchParams = new URLSearchParams(window.location.search);
                const deepLinkData = searchParams.get('data');

                if (deepLinkData) {
                    try {
                        console.debug('[Persistence] Deep Link detected. Attempting hydration.');
                        const jsonString = atob(deepLinkData);
                        const loadedData = JSON.parse(jsonString);

                        // Validate/Safety check? (Basic check)
                        if (loadedData && typeof loadedData === 'object') {
                            const reportData = { ...defaultFormData, ...loadedData };
                            setFormData(reportData);
                            setStepIndex(getResultsStepIndex(reportData));
                            setReportReady(true);
                            setIsLoaded(true);
                            setHasExistingSession(false); // Disable welcome back
                            setSavedCalculationId(undefined); // Treat as new/unsaved unless we want to link it
                            return; // SKIP Local Storage loading
                        }
                    } catch (e) {
                        console.error('[Persistence] Deep link hydration failed, falling back to storage:', e);
                    }
                }

                const stored = localStorage.getItem(STORAGE_KEY);
                console.debug('[Persistence] Loading data from storage. Exists?', !!stored);
                if (!stored) {
                    setIsLoaded(true);
                    return;
                }

                let parsed: PersistedData | null = null;

                // Try to decrypt with unified encryption (handles both vault and session)
                if (isVaultEncrypted(stored) || isSessionEncrypted(stored)) {
                    console.debug('[Persistence] Detected encrypted session');
                    parsed = await decryptData<PersistedData>(stored);
                }

                // If decryption failed or data is legacy format, try legacy decode
                if (!parsed) {
                    console.debug('[Persistence] Attempting legacy decode (or decryption failed)');
                    parsed = deobfuscateLegacy<PersistedData>(stored);
                }

                if (parsed) {
                    console.debug('[Persistence] Data parsed successfully. StepIndex:', parsed.stepIndex, 'ReportReady:', parsed.reportReady);
                    // Check if there's meaningful progress (beyond step 0)
                    if (parsed.stepIndex > 0 || parsed.reportReady) {
                        setHasExistingSession(true);
                        setLastUpdated(new Date(parsed.lastUpdated));
                    }
                    setFormData(parsed.formData);
                    setStepIndex(
                        parsed.stepId ? getNearestStepIndex(parsed.stepId, parsed.formData)
                            : parsed.reportReady ? getResultsStepIndex(parsed.formData)
                                : Math.min(parsed.stepIndex, 1)
                    );
                    setUploadedDocuments(parsed.uploadedDocuments || []);
                    setReportReady(parsed.reportReady || false);
                    setSavedCalculationId(parsed.savedCalculationId);
                    setPriceSource(parsed.priceSource);
                } else {
                    // Data couldn't be decrypted (likely session key was cleared)
                    // Start fresh - this is a privacy feature
                    console.log('Session data could not be decrypted, starting fresh');
                    localStorage.removeItem(STORAGE_KEY);
                }
            } catch (e) {
                console.error('Failed to load saved data:', e);
                localStorage.removeItem(STORAGE_KEY);
            }
            setIsLoaded(true);
        }

        loadData();
    }, []);

    // Save to localStorage whenever data changes (encrypted)
    useEffect(() => {
        if (!isLoaded) return;

        async function saveData() {
            // Sanitize documents before storing (remove sensitive metadata)
            const sanitizedDocuments = uploadedDocuments.map(sanitizeDocumentForStorage);

            const data: PersistedData = {
                formData,
                stepIndex,
                stepId: getActiveSteps(formData)[stepIndex]?.id,
                lastUpdated: new Date().toISOString(),
                uploadedDocuments: sanitizedDocuments,
                reportReady,
                savedCalculationId,
                priceSource
            };

            try {
                // console.debug('[Persistence] Saving data. StepIndex:', stepIndex, 'ReportReady:', reportReady);
                const encrypted = await encryptData(data);
                localStorage.setItem(STORAGE_KEY, encrypted);
            } catch (e) {
                console.error('Failed to save data:', e);
            }
        }

        saveData();
    }, [formData, stepIndex, uploadedDocuments, isLoaded, reportReady, savedCalculationId, priceSource]);

    const updateFormData = useCallback((updates: Partial<ZakatFormData>) => {
        setFormData(prev => applyFormUpdates(prev, updates));
    }, []);

    // A bank can answer after the person has changed amounts or gone to another page, so this always
    // starts from the latest state instead of the state that a page had when it asked.
    const latest = useRef({ formData, uploadedDocuments, stepIndex });
    useLayoutEffect(() => { latest.current = { formData, uploadedDocuments, stepIndex }; }, [formData, uploadedDocuments, stepIndex]);

    const addStatements = useCallback((statements: NewStatement[]) => {
        const { formData, uploadedDocuments, stepIndex } = latest.current;
        const added = addStatementsTo(formData, uploadedDocuments, statements);
        const next = applyFormUpdates(formData, added.updates);
        // Turning on a topic moves the pages after it, so stay on the page that is open
        const openStep = getActiveSteps(formData)[stepIndex]?.id;
        const index = getActiveSteps(next).findIndex(step => step.id === openStep);
        latest.current = { formData: next, uploadedDocuments: added.documents, stepIndex: index >= 0 ? index : stepIndex };
        setFormData(next);
        setUploadedDocuments(added.documents);
        setStepIndex(latest.current.stepIndex);
        return added.replaced;
    }, []);

    const openFormData = useCallback((data: ZakatFormData) => {
        setFormData(data);
        setUploadedDocuments([]);
    }, []);

    const continueSession = useCallback(() => {
        setHasExistingSession(false);
        setSessionDismissed(true);
        // stepIndex is already loaded
    }, []);

    const startFresh = useCallback(() => {
        setFormData(defaultFormData);
        setStepIndex(0);
        setUploadedDocuments([]);
        setHasExistingSession(false);
        setSessionDismissed(true);
        setReportReady(false);
        setSavedCalculationId(undefined); // Clear ID to start new report
        setPriceSource(undefined);
        localStorage.removeItem(STORAGE_KEY);
    }, []);

    const resetCalculator = useCallback(() => {
        setFormData(defaultFormData);
        setStepIndex(0);
        setUploadedDocuments([]);
        setReportReady(false);
        setSavedCalculationId(undefined);
        setPriceSource(undefined);
        localStorage.removeItem(STORAGE_KEY);
    }, []);

    // Only show dialog on initial load, not when navigating within active session
    const showSessionDialog = hasExistingSession && !sessionDismissed;

    // Internal helper to save report to local history (Guest)
    const saveToLocalHistory = useCallback(async (currentFormData: ZakatFormData, currentId?: string) => {
        try {
            // 1. Generate ID if needed
            const id = currentId || crypto.randomUUID();
            const now = new Date();

            // 2. Prepare payload
            const payload = {
                id,
                name: `Calculation ${now.toLocaleDateString()}`,
                formData: currentFormData,
                createdAt: now.toISOString(),
                updatedAt: now.toISOString(),
            };

            // 3. Encrypt payload
            const encryptedPayload = await encryptData(payload);

            // 4. Load history
            const historyRaw = localStorage.getItem(HISTORY_STORAGE_KEY);
            let history: string[] = [];
            if (historyRaw) {
                try {
                    history = JSON.parse(historyRaw);
                } catch (e) {
                    console.error("Failed to parse history", e);
                }
            }

            // 5. Update or Append
            interface HistoryEntry { id: string; name?: string; formData?: ZakatFormData; createdAt?: string; updatedAt?: string }
            const decryptedHistoryPromises = history.map(async (item) => {
                try {
                    return await decryptData<HistoryEntry>(item);
                } catch { return null; }
            });

            const decryptedHistory = (await Promise.all(decryptedHistoryPromises)).filter((h): h is HistoryEntry => h != null);

            const existingIndex = decryptedHistory.findIndex((h: HistoryEntry) => h.id === id);

            if (existingIndex >= 0) {
                // Update existing
                decryptedHistory[existingIndex] = payload;
            } else {
                // Append new
                decryptedHistory.unshift(payload); // Newest first
            }

            // 6. Re-encrypt all
            const reEncryptedHistoryPromises = decryptedHistory.map(item => encryptData(item));
            const reEncryptedHistory = await Promise.all(reEncryptedHistoryPromises);

            localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(reEncryptedHistory));

            return id;

        } catch (e) {
            console.error("Failed to save local history", e);
            return currentId || '';
        }
    }, []);

    const markReportReady = useCallback(() => {
        console.debug('[Persistence] Marking report ready');
        setReportReady(true);
    }, []);

    // Explicitly load a calculation into the active session
    const loadCalculation = useCallback((data: ZakatFormData, id: string) => {
        openFormData(data);
        setSavedCalculationId(id);
        setStepIndex(0);
        setReportReady(true);
        setHasExistingSession(false);
        setSessionDismissed(true);
    }, [openFormData]);

    const value = {
        formData,
        openFormData,
        stepIndex,
        updateFormData,
        setStepIndex,
        uploadedDocuments,
        addStatements,
        setDocuments: setUploadedDocuments,
        hasExistingSession: showSessionDialog,
        lastUpdated,
        continueSession,
        startFresh,
        resetCalculator,
        isLoaded,
        reportReady,
        markReportReady,
        savedCalculationId,
        setSavedCalculationId,
        priceSource,
        setPriceSource,
        loadCalculation,
        saveToLocalHistory
    };

    return (
        <ZakatPersistenceContext.Provider value={value}>
            {children}
        </ZakatPersistenceContext.Provider>
    );
}

export function useZakatPersistence() {
    const context = useContext(ZakatPersistenceContext);
    if (!context) {
        throw new Error('useZakatPersistence must be used within a ZakatPersistenceProvider');
    }
    return context;
}
