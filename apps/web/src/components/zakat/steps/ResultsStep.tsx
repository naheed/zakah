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

import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { type ZakatCalculationResult, type ZakatFormData, createZakatReport, formatCurrency, getCountry, toDay } from "@zakatflow/core";
import { useAuth } from "@/hooks/useAuth";
import { useMetalPrices } from "@/hooks/useMetalPrices";
import { useIsMobile } from "@/hooks/use-mobile";
import { useNisab } from "@/hooks/useNisab";
import { usePrivacyVault } from "@/hooks/usePrivacyVault";
import { useSavedCalculations } from "@/hooks/useSavedCalculations";
import { useToast } from "@/hooks/use-toast";
import { useTrackCalculation } from "@/hooks/useTrackCalculation";
import { useZakatPersistence } from "@/hooks/useZakatPersistence";
import { AnalyticsEvents, trackEvent } from "@/lib/analytics";
import { generateCSV } from "@/lib/csvExport";
import { getMetalPrices, toDollars } from "@/lib/region";
import { hasSameAnswers, priceSourceOf, type ReportPrices } from "@/lib/reportPrices";
import { getDebtConditions, getNothingDueText, getPricesText, getZakatFormula } from "@/lib/reportRows";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { BackupPricesNotice } from "../BackupPricesNotice";
import { getMethodName } from "../MethodPicker";
import { SavedPricesNotice } from "../SavedPricesNotice";
import { SubtotalNotice } from "../SubtotalNotice";
import { ZakatSankeyChart } from "../ZakatSankeyChart";
import { CompareMethods } from "../report/CompareMethods";
import { LinkNotice } from "../report/LinkNotice";
import { NextSteps } from "../report/NextSteps";
import { ShareReport } from "../report/ShareReport";
import { WorkedOut } from "../report/WorkedOut";

interface ResultsStepProps {
  data: ZakatFormData;
  updateData: (updates: Partial<ZakatFormData>) => void;
  calculations: ZakatCalculationResult;
  calculationName?: string;
  savedCalculationId?: string;
  onStartOver?: () => void;
  onEditCalculation?: () => void;
}

/** The answer, one list that shows how it was worked out, and what to do next. */
export function ResultsStep({ data, updateData, calculations, calculationName, savedCalculationId, onStartOver, onEditCalculation }: ResultsStepProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const { persistenceMode, status: vaultStatus } = usePrivacyVault();
  const isMobile = useIsMobile();
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const [isComparing, setIsComparing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const { trackCalculation } = useTrackCalculation();
  const { calculations: savedCalculations, refreshCalculations, saveCalculation, updateCalculation, canSave, shownPrices } = useSavedCalculations();
  const { data: priceRow, isLoading: pricesLoading } = useNisab();
  const metalPrices = useMetalPrices();
  const { currency } = data;
  const country = getCountry(data).meta.code.toLowerCase();
  const { totalAssets, totalLiabilities, netZakatableWealth, nisab, isAboveNisab, zakatDue, zakatRate, assetBreakdown, enhancedBreakdown } = calculations;
  const format = (amount: number) => formatCurrency(amount, currency, 0);

  // Track anonymous usage metrics when results are shown
  useEffect(() => {
    if (pricesLoading) return;
    trackCalculation({
      totalAssets: toDollars(totalAssets, priceRow, currency),
      zakatDue: toDollars(zakatDue, priceRow, currency),
      methodology: data.madhab,
      country,
      isAboveNisab,
    });
  }, [totalAssets, zakatDue, isAboveNisab, data.madhab, country, priceRow, pricesLoading, currency, trackCalculation]);

  useEffect(() => {
    if (user) refreshCalculations();
  }, [user, refreshCalculations]);

  const { resetCalculator, markReportReady, savedCalculationId: contextSavedCalculationId, setSavedCalculationId, priceSource, setPriceSource, reportLink } = useZakatPersistence();
  const saveAttempted = useRef(false);
  // This step stays on screen while it fades out, and must not report on the emptied form
  const isResetting = useRef(false);

  // Use prop if available (legacy/prop-drilling), otherwise context
  const activeSavedId = savedCalculationId || contextSavedCalculationId;
  // A report from a link can be someone else's, so it is saved only when the person asks
  const asksToSave = !!reportLink && !activeSavedId;
  const savedReport = savedCalculations.find(calc => calc.id === activeSavedId);
  // A report that stays on this device can't be read anywhere else
  const canShare = !!user && !!savedReport && !['loading', 'unavailable'].includes(vaultStatus) && persistenceMode !== 'local';
  const isUnchanged = !!savedReport && hasSameAnswers(savedReport.form_data, data);
  const today = getMetalPrices(priceRow, currency);
  const todaysPrices: ReportPrices | null = priceRow && today.isLive
    ? { gold: today.gold, silver: today.silver, currency, asOf: priceRow.date }
    : null;

  const handleUseTodaysPrices = async (prices: ReportPrices) => {
    if (!activeSavedId) {
      setPriceSource(prices);
      return;
    }
    // If it can't be saved, the report keeps its own prices and the person can try again
    if (await updateCalculation(activeSavedId, data, calculationName, prices)) setPriceSource(prices);
  };

  const handleMethodChange = (madhab: ZakatFormData["madhab"]) => {
    saveAttempted.current = false; // Choosing a method is a change to the report, so it is saved again
    updateData({ madhab });
  };

  const saveNew = useCallback(async () => {
    const defaultName = `Calculation ${new Date().toLocaleDateString()}`;
    const result = await saveCalculation(calculationName || defaultName, 'gregorian', new Date().getFullYear(), data);
    if (!result?.id) return;
    setSavedCalculationId(result.id);
    if (shownPrices.asOf) setPriceSource(shownPrices);
  }, [saveCalculation, calculationName, data, setSavedCalculationId, shownPrices, setPriceSource]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await saveNew();
    } finally {
      setIsSaving(false);
    }
  };

  // Mark report as ready and Auto-Save when viewing results
  useEffect(() => {
    if (isResetting.current) return;

    // 1. Mark ready (UI state)
    markReportReady();

    // 2. Auto-Save Logic (Unified for Guest & User)
    const performAutoSave = async () => {
      if (!canSave || asksToSave || saveAttempted.current) return;
      // A report that was open before a reload also keeps its own prices. Ones saved at backup prices get the real ones.
      if (savedReport && !priceSource && savedReport.prices?.asOf !== null) {
        setPriceSource(priceSourceOf(savedReport));
        return;
      }
      saveAttempted.current = true;
      // Viewing a report must not change it
      if (isUnchanged && (priceSource || shownPrices.asOf === null)) return;

      try {
        if (activeSavedId) {
          // Update existing
          console.debug('[AutoSave] Updating existing calculation:', activeSavedId);
          const result = await updateCalculation(activeSavedId, data, calculationName);
          if (result && shownPrices.asOf) setPriceSource(shownPrices);
        } else {
          // Create new
          console.debug('[AutoSave] Creating new calculation');
          await saveNew();
        }
      } catch (e) {
        console.error('[AutoSave] Failed:', e);
      }
    };

    performAutoSave();

  }, [markReportReady, canSave, asksToSave, activeSavedId, saveNew, updateCalculation, data, calculationName, savedReport, isUnchanged, priceSource, setPriceSource, shownPrices]);

  const handleDownload = async () => {
    setIsGeneratingPDF(true);
    try {
      const { generateZakatPDFV2 } = await import("../ZakatPDFDocumentV2");
      await generateZakatPDFV2(createZakatReport(data, calculations), metalPrices, user?.email?.split('@')[0]);
      trackEvent("Export", AnalyticsEvents.EXPORT.PDF);
      toast({ title: "Report downloaded" });
    } catch (error) {
      console.error("PDF generation error:", error);
      toast({
        title: "We couldn't make the PDF",
        description: "Try again, or download the spreadsheet at the end of this page.",
        variant: "destructive",
      });
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  const handleReset = () => {
    isResetting.current = true;
    resetCalculator();
    onStartOver?.();
    window.scrollTo({ top: 0 });
  };

  const handleDownloadCSV = () => {
    generateCSV(createZakatReport(data, calculations), `zakat-report-${toDay()}.csv`, metalPrices);
    trackEvent("Export", AnalyticsEvents.EXPORT.CSV);
    toast({ title: "Spreadsheet downloaded" });
  };

  const conditions = getDebtConditions(data);

  // Nothing was entered
  if (totalAssets === 0 && zakatDue === 0 && totalLiabilities === 0 && !calculations.unassessedAssets?.length) {
    return (
      <div className="max-w-xl space-y-4">
        <h1 className="text-xl font-semibold text-foreground">Nothing to show yet</h1>
        <p className="text-muted-foreground">Enter what you have, and we'll work out your Zakat.</p>
        <Button size="lg" onClick={onEditCalculation}>Enter amounts</Button>
      </div>
    );
  }

  return (
    <div className="max-w-xl space-y-12">
      <div className="space-y-6">
        <BackupPricesNotice />
        {priceSource && (asksToSave || (savedReport && canSave)) && (
          <SavedPricesNotice
            prices={shownPrices}
            todaysPrices={todaysPrices}
            savedZakatDue={savedReport && isUnchanged && Math.abs(savedReport.zakat_due - zakatDue) >= 0.005 ? savedReport.zakat_due : undefined}
            onUseTodaysPrices={handleUseTodaysPrices}
          />
        )}
        <SubtotalNotice items={calculations.unassessedAssets} data={data} />

        <div>
          <h1 className="text-lg font-semibold text-foreground">Zakat due</h1>
          <p className="break-words text-2xl font-semibold tabular-nums text-foreground" data-testid="zakat-due-amount">
            {format(zakatDue)}
          </p>
          <p className="mt-2 text-muted-foreground" data-testid="zakat-formula">
            {isAboveNisab
              ? `${getZakatFormula(data, calculations, format)}. `
              : `${getNothingDueText(calculations, format)} `}
            Method: {getMethodName(data.madhab)}.{" "}
            <Button variant="link" className="h-auto p-0 font-normal underline" aria-expanded={isComparing} onClick={() => setIsComparing(!isComparing)}>
              {isComparing ? "Close the comparison" : "Compare methods"}
            </Button>
          </p>
        </div>
        {conditions.length > 0 && (
          <div className="space-y-1 text-foreground" data-testid="debt-conditions">
            <p className="font-semibold">Check your debts</p>
            {conditions.map(text => <p key={text}>{text}</p>)}
            <p className="text-muted-foreground">If this changes your debts, choose Edit amounts and enter only what counts.</p>
          </div>
        )}
        {isComparing && <CompareMethods data={data} onChange={handleMethodChange} format={format} />}

        <div className="flex flex-wrap items-center gap-2">
          <Button size="lg" onClick={handleDownload} disabled={isGeneratingPDF}>{isGeneratingPDF ? "Preparing report" : "Download report"}</Button>
          {asksToSave && (
            <Button size="lg" variant="outline" onClick={handleSave} disabled={!canSave || isSaving}>{isSaving ? "Saving" : "Save report"}</Button>
          )}
          <Button size="lg" variant="ghost" className="px-4" onClick={onEditCalculation}>Edit amounts</Button>
        </div>
        {asksToSave && <p className="text-muted-foreground">This report came from a link, so it isn't in your Reports yet.</p>}
      </div>

      <div className="space-y-4">
        <WorkedOut data={data} result={calculations} format={format} />
        <p className="text-sm text-muted-foreground" data-testid="prices">
          {getPricesText(data, calculations, metalPrices)}
        </p>
      </div>

      <NextSteps data={data} result={calculations} format={format} isSignedIn={!!user} isSaved={!asksToSave}
        link={reportLink && <LinkNotice link={reportLink} />}
        share={canShare && (
          <ShareReport
            calculationId={savedReport.id}
            copy={{
              name: savedReport.name,
              formData: savedReport.form_data,
              zakatDue: savedReport.zakat_due,
              isAboveNisab: savedReport.is_above_nisab,
              prices: savedReport.prices ?? shownPrices,
              savedAt: savedReport.updated_at,
            }}
          />
        )}
      />

      <section>
        <h2 className="mb-4 text-lg font-semibold text-foreground">The same as a chart</h2>
        <ZakatSankeyChart
          data={{ ...assetBreakdown, totalLiabilities, zakatDue, netZakatableWealth, zakatRate }}
          enhancedData={{ enhancedBreakdown, totalLiabilities, zakatDue, netZakatableWealth, zakatRate, calculationMode: data.madhab, madhab: data.madhab }}
          currency={currency}
          width={isMobile ? 320 : 576}
          height={isMobile ? 300 : 420}
          showLabels={!isMobile}
          showFullscreenButton={true}
        />
      </section>

      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <Button variant="link" className="px-0 font-normal underline" onClick={handleDownloadCSV}>Download as a spreadsheet</Button>
        <Button variant="link" className="px-0 font-normal underline" asChild><Link to="/share">Share ZakatFlow</Link></Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="link" className="px-0 font-normal underline">Start over</Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Start over?</AlertDialogTitle>
              <AlertDialogDescription>
                This clears the amounts and choices in this calculation. Reports you already saved stay.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleReset}>Start over</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}
