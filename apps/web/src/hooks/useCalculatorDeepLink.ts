import { useEffect, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { useZakatPersistence } from '@/hooks/useZakatPersistence';
import { ZAKAT_PRESETS, defaultFormData } from '@zakatflow/core';
import { trackEvent, AnalyticsEvents } from '@/lib/analytics';
import { Madhab } from '@zakatflow/core';
import { getResultsStepIndex, getNearestStepIndex, getStepLink } from '@/lib/wizardSteps';
import { isMethod } from '@/lib/methods';
import { forgetReportLink, hasReportLink, readReportLink } from '@/lib/reportLink';
import { toast } from '@/hooks/use-toast';

/**
 * Validates if the provided string is a known ZMCS preset ID
 */
function isValidPreset(id: string | null): boolean {
    return isMethod(id);
}

/**
 * Hook to handle deep linking into the calculator
 * 
 * Supports:
 * - ?methodology=preset_id (e.g. tahir_anwar)
 * - ?step=step_id (e.g. liquid-assets)
 * - ?step=index (e.g. 2)
 * - a report link, see lib/reportLink.ts
 */
export function useCalculatorDeepLink() {
    const [searchParams, setSearchParams] = useSearchParams();
    const {
        formData,
        updateFormData,
        setDocuments,
        setStepIndex,
        isLoaded,
    } = useZakatPersistence();

    // Use a ref to track if we've already applied deep link logic to prevent double-firing
    const processedRef = useRef(false);
    const [isReady, setIsReady] = useState(false);
    const location = useLocation();

    useEffect(() => {
        if (!isLoaded || processedRef.current) return;
        // Only the address the calculator opened with counts. Later ones come from its own steps.
        processedRef.current = true;
        setIsReady(true);

        let paramsChanged = false;
        const methodology = searchParams.get('methodology');
        const stepParam = searchParams.get('step');

        // Track new params to be set if we modify them
        const newParams = new URLSearchParams(searchParams);

        // 1. Handle Methodology
        if (isValidPreset(methodology)) {
            console.log(`[DeepLink] Applying methodology: ${methodology}`);
            updateFormData({ madhab: methodology as Madhab });

            trackEvent('DeepLink', AnalyticsEvents.WIZARD.DEEP_LINK, methodology!);

            // SEO Update: Dynamically update document title for shareable links
            const presetName = ZAKAT_PRESETS[methodology!].meta.name;
            document.title = `Calculate Zakat (${presetName}) - ZakatFlow`;

            // Clean up param
            newParams.delete('methodology');
            paramsChanged = true;
        }

        // 2. Handle Step Navigation
        if (stepParam && location.state?.calculatorStep) {
            // Back, Forward or a reload: return to the step without changing any choices
            setStepIndex(getNearestStepIndex(stepParam, formData));
        } else if (stepParam) {
            let stepIndex: number | null = null;

            // Try parsing as number first
            const parsedIndex = parseInt(stepParam, 10);
            if (!isNaN(parsedIndex)) {
                stepIndex = parsedIndex;
            } else {
                const link = getStepLink(stepParam, formData);
                if (link) {
                    stepIndex = link.index;
                    updateFormData(link.updates);
                }
            }

            if (stepIndex !== null) {
                console.log(`[DeepLink] Jumping to step: ${stepParam} -> Index ${stepIndex}`);
                setStepIndex(stepIndex);

                newParams.delete('step');
                paramsChanged = true;

                trackEvent('DeepLink', AnalyticsEvents.WIZARD.JUMP_TO_STEP, stepParam!);
            } else {
                console.warn(`[DeepLink] Invalid step parameter: ${stepParam}`);
            }
        }

        // 3. Handle Full Data Hydration (Report View)
        if (hasReportLink()) {
            const loadedData = readReportLink();
            forgetReportLink();
            if (loadedData) {
                // Report links leave out the nisab standard when it is the form default
                updateFormData({ nisabStandard: defaultFormData.nisabStandard, ...loadedData });
                setDocuments([]); // They filled in the amounts that were there before

                // If data provided, assume they want to see results
                setStepIndex(getResultsStepIndex({ ...defaultFormData, ...loadedData }));

                trackEvent('DeepLink', AnalyticsEvents.WIZARD.HYDRATE, 'success');
            } else {
                toast({
                    title: "This report link doesn't work",
                    description: 'Part of it is missing or changed. Copy the whole link from your chat and open it again, or ask your assistant for a new one.',
                    variant: 'destructive',
                });
            }
        }

        if (paramsChanged) {
            setSearchParams(newParams, { replace: true });
        }

    }, [isLoaded, searchParams, setSearchParams, updateFormData, setDocuments, setStepIndex, formData, location.state]);

    /** True once the step, method or report that the address asked for is open. */
    return { isReady };
}
