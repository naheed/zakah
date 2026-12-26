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

import { useEffect, useRef, useState, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { calculateZakat, formatCurrency, ZakatFormData } from "@zakatflow/core";
import { useMetalPrices } from "@/hooks/useMetalPrices";
import { trackEvent, setUserProperties, AnalyticsEvents } from "@/lib/analytics";
import { useZakatPersistence } from "@/hooks/useZakatPersistence";
import { usePresence } from "@/hooks/usePresence";
import { WelcomeStep } from "./steps/WelcomeStep";
import { SetupStep } from "./steps/SetupStep";
import { SimpleModeStep } from "./steps/SimpleModeStep";
import { LiquidAssetsStep } from "./steps/LiquidAssetsStep";
import { PreciousMetalsStep } from "./steps/PreciousMetalsStep";
import { CryptoStep } from "./steps/CryptoStep";
import { InvestmentsStep } from "./steps/InvestmentsStep";
import { RetirementStep } from "./steps/RetirementStep";
import { TrustsStep } from "./steps/TrustsStep";
import { RealEstateStep } from "./steps/RealEstateStep";
import { BusinessStep } from "./steps/BusinessStep";
import { IlliquidAssetsStep } from "./steps/IlliquidAssetsStep";
import { DebtOwedToYouStep } from "./steps/DebtOwedToYouStep";
import { LiabilitiesStep } from "./steps/LiabilitiesStep";
import { TaxStep } from "./steps/TaxStep";
import { ResultsStep } from "./steps/ResultsStep";
import { Footer } from "./Footer";
import { OtherTopics } from "./OtherTopics";
import { StepNavigation } from "./StepNavigation";
import { StepNavigatorDrawer } from "./StepNavigatorDrawer";
import { PresenceIndicator } from "./PresenceIndicator";
import { PrivacyShield } from "@/components/vault/PrivacyShield";
import { Button } from "@/components/ui/button";
import { SavedCalculation } from "@/hooks/useSavedCalculations";
import { priceSourceOf } from "@/lib/reportPrices";

import { getActiveSteps, getResultsStepIndex } from "@/lib/wizardSteps";
import { applyFormUpdates } from "@/lib/formUpdates";
import { subtractAmounts } from "@/lib/formAmounts";
import { type NewStatement, addStatement, dropClearedAmounts } from "@/lib/statements";
import { type Topic, getTopic } from "@/lib/topics";
import { useCalculatorDeepLink } from "@/hooks/useCalculatorDeepLink";
import { useStepHistory } from "@/hooks/useStepHistory";

export function ZakatWizard() {
  const [searchParams, setSearchParams] = useSearchParams();

  // Initialize deep linking logic
  const { isReady } = useCalculatorDeepLink();

  const {
    formData,
    stepIndex: currentStepIndex,
    setStepIndex: setCurrentStepIndex,
    updateFormData,
    uploadedDocuments,
    addDocument,
    removeDocument,
    setDocuments,
    hasExistingSession,
    lastUpdated,
    continueSession,
    startFresh,
    isLoaded,
    openFormData,
    setPriceSource,
  } = useZakatPersistence();

  // Handle ?start=1 query param to skip welcome step
  useEffect(() => {
    if (searchParams.get('start') === '1' && currentStepIndex === 0 && isLoaded) {
      setCurrentStepIndex(1);
      // Clean up the URL
      searchParams.delete('start');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams, currentStepIndex, setCurrentStepIndex, isLoaded]);

  const [calculationName, setCalculationName] = useState<string | undefined>();
  const [savedCalculationId, setSavedCalculationId] = useState<string | undefined>();


  // Presence tracking for collaborative editing
  const { presentUsers, updatePresence } = usePresence(savedCalculationId);

  // Check for loaded calculation from saved calculations page
  useEffect(() => {
    const loadedCalc = localStorage.getItem('zakat-load-calculation');
    if (loadedCalc) {
      try {
        const calc: SavedCalculation = JSON.parse(loadedCalc);
        openFormData(calc.form_data);
        setCalculationName(calc.name);
        setSavedCalculationId(calc.id);
        setPriceSource(priceSourceOf(calc));
        // Go to results step
        setCurrentStepIndex(getResultsStepIndex(calc.form_data));
      } catch (e) {
        console.error('Error loading calculation:', e);
      }
      localStorage.removeItem('zakat-load-calculation');
    }
  }, [openFormData, setCurrentStepIndex, setPriceSource]);

  const activeSteps = getActiveSteps(formData);
  const currentStep = activeSteps[currentStepIndex] || activeSteps[0];

  /** Turning a topic on or off moves the pages after it, so stay on the page that is open. */
  const updateData = useCallback((updates: Partial<ZakatFormData>) => {
    const index = getActiveSteps(applyFormUpdates(formData, updates)).findIndex(step => step.id === currentStep.id);
    updateFormData(updates);
    if (index >= 0) setCurrentStepIndex(index);
  }, [formData, currentStep.id, updateFormData, setCurrentStepIndex]);

  // A page can be open only because it has amounts, as in an old report. It must not close when they are cleared.
  const currentTopic = getTopic(currentStep.id);
  const needsTick = isLoaded && !!currentTopic && !formData[currentTopic.flag];
  useEffect(() => {
    if (needsTick) updateFormData({ [currentTopic.flag]: true });
  }, [needsTick, currentTopic, updateFormData]);

  const goToNext = useCallback(() => {
    if (currentStepIndex < activeSteps.length - 1) {
      setCurrentStepIndex(currentStepIndex + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [currentStepIndex, activeSteps.length, setCurrentStepIndex]);

  const goToPrevious = useCallback(() => {
    if (currentStepIndex > 0) {
      setCurrentStepIndex(currentStepIndex - 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [currentStepIndex, setCurrentStepIndex]);

  const goToStep = useCallback((index: number) => {
    if (index >= 0 && index < activeSteps.length) {
      setCurrentStepIndex(index);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [activeSteps.length, setCurrentStepIndex]);

  useStepHistory({ stepId: currentStep.id, formData, isReady, onStepChange: goToStep });

  // Update presence when step changes
  useEffect(() => {
    if (savedCalculationId && currentStep) {
      updatePresence(currentStep.title);
    }
  }, [savedCalculationId, currentStep, updatePresence]);

  const { goldPrice, silverPrice } = useMetalPrices();

  // Calculate Zakat (Moved up to be available for Analytics effect)
  const calculations = calculateZakat(formData, silverPrice, goldPrice);



  // Analytics Tracking
  useEffect(() => {
    if (currentStep) {
      // 1. Track step view
      trackEvent(
        'Wizard',
        AnalyticsEvents.WIZARD.STEP_VIEW,
        currentStep.title
      );

      // 2. Update User Properties (Segmentation)
      // We do this on every step to capture changes (e.g. toggling simple mode)
      setUserProperties({
        madhab: formData.madhab || 'unknown',
        simple_mode: formData.isSimpleMode,
        calendar: formData.calendarType,
        nisab: formData.nisabStandard
      });

      // 3. Track completion if results
      if (currentStep.id === 'results') {
        try {
          // PRIVACY-SAFE METRICS:
          // We do NOT track raw financial values. We bucket into broad tiers.
          // Tier 1: Micro (<$100)
          // Tier 2: Low ($100-$1k)
          // Tier 3: Medium ($1k-$5k)
          // Tier 4: High ($5k-$10k)
          // Tier 5: Very High (>$10k)
          const due = calculations.zakatDue || 0;
          let tier = 'Tier 1 (<$100)';
          if (due >= 10000) tier = 'Tier 5 (>$10k)';
          else if (due >= 5000) tier = 'Tier 4 ($5k-$10k)';
          else if (due >= 1000) tier = 'Tier 3 ($1k-$5k)';
          else if (due >= 100) tier = 'Tier 2 ($100-$1k)';

          // Send the tier string, NOT the value.
          trackEvent(
            'Wizard',
            AnalyticsEvents.WIZARD.COMPLETE,
            tier
          );
        } catch (err) {
          console.error(err);
          trackEvent('Wizard', AnalyticsEvents.WIZARD.ERROR, 'Calculation Error');
        }
      }
    }
  }, [currentStep, formData.madhab, formData.isSimpleMode, formData.calendarType, formData.nisabStandard, calculations.zakatDue]);

  const handleDocumentAdded = (doc: NewStatement) => {
    const { statement, updates, replacedIds } = addStatement(formData, uploadedDocuments, doc);
    updateData(updates);
    addDocument(statement, replacedIds);
    return replacedIds.length > 0;
  };

  const handleRemoveDocument = (id: string) => {
    const removed = uploadedDocuments.find(doc => doc.id === id);
    if (removed) updateData(subtractAmounts(formData, removed.extractedData));
    removeDocument(id);
  };

  // When leaving the first page, and not on it, because the person can still undo there
  const lastStepId = useRef(currentStep.id);
  useEffect(() => {
    if (lastStepId.current === 'setup' && currentStep.id !== 'setup') {
      const documents = dropClearedAmounts(uploadedDocuments, formData);
      if (documents !== uploadedDocuments) setDocuments(documents);
    }
    lastStepId.current = currentStep.id;
  }, [currentStep.id, uploadedDocuments, formData, setDocuments]);

  // Don't render until we've loaded persisted data
  if (!isLoaded) {
    return (
      <div className="min-h-[calc(100dvh-4rem)] bg-background flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    );
  }

  // Check if we're on welcome page
  const isWelcomePage = currentStep.id === 'welcome';

  /** The pages with amounts, which are the ones we count */
  const amountSteps = activeSteps.filter(step => !['welcome', 'setup', 'results'].includes(step.id));
  const amountStepNumber = amountSteps.indexOf(currentStep) + 1;

  const openStep = (id: string, data: ZakatFormData = formData) => {
    const index = getActiveSteps(data).findIndex(step => step.id === id);
    setCurrentStepIndex(index);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /** The first page leads to a quick estimate or to the pages for what was ticked. */
  const startAmounts = (isSimpleMode: boolean) => {
    updateFormData({ isSimpleMode });
    setCurrentStepIndex(currentStepIndex + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const addTopic = (topic: Topic) => {
    updateFormData({ [topic.flag]: true });
    openStep(topic.id, { ...formData, [topic.flag]: true });
  };

  // A new calculation must not be saved over the report that was open before it
  const forgetSavedReport = () => {
    setCalculationName(undefined);
    setSavedCalculationId(undefined);
  };

  // Handle loading a saved calculation from WelcomeStep
  const handleLoadCalculation = (calc: SavedCalculation) => {
    openFormData(calc.form_data);
    setCalculationName(calc.name);
    setSavedCalculationId(calc.id);
    setPriceSource(priceSourceOf(calc));
    // Go to results step
    setCurrentStepIndex(getResultsStepIndex(calc.form_data));
  };

  const handleViewResults = () => {
    // Navigate to results step
    const resultsIndex = activeSteps.findIndex(s => s.id === 'results');
    if (resultsIndex >= 0) {
      setCurrentStepIndex(resultsIndex);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const renderStep = () => {
    // Common props for asset steps
    const assetStepProps = {
      data: formData,
      updateData,
      uploadedDocuments,
      onDocumentAdded: handleDocumentAdded,
      onRemoveDocument: handleRemoveDocument,
    };

    switch (currentStep.id) {
      case 'welcome':
        return <WelcomeStep onNext={goToNext} onLoadCalculation={handleLoadCalculation} onStartOver={forgetSavedReport} onViewResults={handleViewResults} />;
      case 'setup':
        return <SetupStep data={formData} updateData={updateFormData} />;
      case 'simple-mode':
        return <SimpleModeStep data={formData} updateData={updateFormData} />;
      case 'liquid-assets':
        return <LiquidAssetsStep {...assetStepProps} />;
      case 'precious-metals':
        return <PreciousMetalsStep {...assetStepProps} />;
      case 'crypto':
        return <CryptoStep {...assetStepProps} />;
      case 'investments':
        return <InvestmentsStep {...assetStepProps} />;
      case 'retirement':
        return <RetirementStep {...assetStepProps} />;
      case 'trusts':
        return <TrustsStep {...assetStepProps} />;
      case 'real-estate':
        return <RealEstateStep {...assetStepProps} />;
      case 'business':
        return <BusinessStep {...assetStepProps} />;
      case 'illiquid-assets':
        return <IlliquidAssetsStep {...assetStepProps} />;
      case 'debt-owed-to-you':
        return <DebtOwedToYouStep {...assetStepProps} />;
      case 'liabilities':
        return (
          <>
            <LiabilitiesStep {...assetStepProps} />
            <OtherTopics data={formData} onAdd={addTopic} />
          </>
        );
      case 'tax':
        return <TaxStep {...assetStepProps} />;
      case 'results':
        return (
          <ResultsStep
            data={formData}
            updateData={updateFormData}
            calculations={calculations}
            calculationName={calculationName}
            savedCalculationId={savedCalculationId}
            onStartOver={forgetSavedReport}
            onEditCalculation={() => goToStep(activeSteps.findIndex(step => step.id === 'setup') + 1)}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-[calc(100dvh-4rem)] bg-background">

      <main className={`overflow-x-clip ${isWelcomePage ? 'w-full' : `max-w-4xl mx-auto px-6 pt-4 ${currentStep.id === 'results' ? 'pb-12' : 'pb-32'}`}`}>
        {!isWelcomePage && (
          <div className="mb-2 flex min-h-12 items-center justify-between gap-2">
            {currentStep.id === 'setup' ? <span /> : (
              <Button variant="link" className="px-0 font-normal underline" onClick={goToPrevious}>Back</Button>
            )}
            <div className="flex items-center gap-2">
              {presentUsers.length > 0 && <PresenceIndicator users={presentUsers} />}
              <PrivacyShield />
              {currentStep.id !== 'setup' && amountSteps.length > 1 && (
                <StepNavigatorDrawer steps={activeSteps.filter(step => step.id !== 'welcome')} currentStep={currentStep} onStepSelect={step => openStep(step.id)}>
                  <Button variant="link" className="px-0 font-normal underline" aria-label={amountStepNumber ? `${amountStepNumber} of ${amountSteps.length}. Go to a page` : undefined}>
                    {amountStepNumber ? `${amountStepNumber} of ${amountSteps.length}` : 'All pages'}
                  </Button>
                </StepNavigatorDrawer>
              )}
            </div>
          </div>
        )}

        <div key={currentStep.id} className={isWelcomePage ? undefined : 'animate-in fade-in motion-reduce:animate-none'}>
          {renderStep()}
        </div>
      </main>
      {currentStep.id === 'results' && <Footer />}

      {currentStep.id === 'setup' && (
        <StepNavigation onNext={() => startAmounts(false)}>
          <Button variant="link" className="px-0 font-normal underline" onClick={() => startAmounts(true)}>Quick estimate</Button>
        </StepNavigation>
      )}
      {amountStepNumber > 0 && (
        <StepNavigation onNext={goToNext}>
          <p className="text-sm text-muted-foreground">Counts so far</p>
          <p className="font-semibold tabular-nums" data-testid="counts-so-far">{formatCurrency(calculations.netZakatableWealth, formData.currency)}</p>
        </StepNavigation>
      )}
    </div>
  );
}
