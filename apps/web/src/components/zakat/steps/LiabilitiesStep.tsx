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

import { ZakatFormData } from "@zakatflow/core";
import { liabilitiesContent } from "@/content/steps";
import { AssetStepWrapper } from "../AssetStepWrapper";
import { CurrencyInput } from "../CurrencyInput";
import { UploadedDocument } from "@zakatflow/core";
import { AssetStepProps, getDocumentContributionsForField } from "@/hooks/useDocumentExtraction";
import { WhyTooltip } from "../WhyTooltip";
import { getFiqhExplanations } from "@/content/fiqhExplanations";

import { ZAKAT_PRESETS } from "@zakatflow/core";

export function LiabilitiesStep({ data, updateData, uploadedDocuments, onDocumentAdded, onRemoveDocument, questionNumber }: AssetStepProps) {
  const isHousehold = data.isHousehold;

  // Determine expense period from methodology
  const methodId = data.madhab || 'bradford';
  const config = ZAKAT_PRESETS[methodId] || ZAKAT_PRESETS['bradford'];
  const liabMethod = config.liabilities.method;
  const personalTypes = (config.liabilities.personal_debt?.types || {}) as Record<string, string>;
  const fiqhExplanations = getFiqhExplanations(config);

  // Per-field annualization checks (driven by type rules, not global method)
  const housingAnnualized = personalTypes.housing === '12_months' || personalTypes.housing === 'full';
  const livingAnnualized = personalTypes.living_expenses === '12_months' || personalTypes.living_expenses === 'full';
  const studentLoansAnnualized = personalTypes.student_loans === '12_months' || personalTypes.student_loans === 'full';
  const isNoDeduction = liabMethod === 'no_deduction';

  // Dynamic Content for AssetStepWrapper
  const dynamicContent = {
    ...liabilitiesContent,
    introByMethodology: {
      ...liabilitiesContent.introByMethodology,
      [methodId]: {
        ...liabilitiesContent.introByMethodology?.[methodId as keyof typeof liabilitiesContent.introByMethodology],
        summary: isNoDeduction
          ? "Debts are not deductible under this methodology."
          : housingAnnualized
            ? "Only immediate debts due within 12 months are deductible. Long-term mortgage principal and deferred loans don't reduce your Zakatable wealth."
            : "Only what you plan to pay this month is deductible. Future obligations do not reduce your current Zakatable wealth."
      }
    }
  };

  const livingExpensesDesc = isNoDeduction
    ? "Rent, utilities, groceries, transport — not deductible under this methodology"
    : livingAnnualized
      ? "Rent, utilities, groceries, transport — annualized (×12)"
      : "Rent, utilities, groceries, transport — current month only";

  const mortgageDesc = isNoDeduction
    ? "Not deductible under this methodology"
    : housingAnnualized
      ? "12 months deductible under this methodology"
      : "Current month's payment deductible only";

  return (
    <AssetStepWrapper
      content={dynamicContent}
      stepId="liabilities"
      questionNumber={questionNumber}
      data={data}
      updateData={updateData}
      uploadedDocuments={uploadedDocuments}
      onDocumentAdded={onDocumentAdded}
      onRemoveDocument={onRemoveDocument}
      showUpload={true}
      uploadLabel="Upload Financial Statement"
      uploadDescription="Credit card, mortgage, or loan statements"
      householdReminder="Include expenses and debts that you and your spouse are responsible for, such as household bills. Leave out debts in a child's name."
    >
      <CurrencyInput
        label={
          <span className="flex items-center gap-2">
            Monthly Living Expenses
            <WhyTooltip {...fiqhExplanations.monthlyLiving} />
          </span>
        }
        description={livingExpensesDesc}
        householdDescription="Combined living expenses for you and your spouse"
        isHousehold={isHousehold}
        value={data.monthlyLivingExpenses}
        onChange={(value) => updateData({ monthlyLivingExpenses: value })}
        documentContributions={getDocumentContributionsForField(uploadedDocuments, 'monthlyLivingExpenses')}
        testId="monthly-living-expenses-input"
      />

      <CurrencyInput
        label={
          <span className="flex items-center gap-2">
            Monthly Mortgage Payment
            <WhyTooltip {...fiqhExplanations.mortgageDeduction} />
          </span>
        }
        description={mortgageDesc}
        householdDescription="Combined mortgage for your household"
        isHousehold={isHousehold}
        value={data.monthlyMortgage}
        onChange={(value) => updateData({ monthlyMortgage: value })}
        documentContributions={getDocumentContributionsForField(uploadedDocuments, 'monthlyMortgage')}
        testId="monthly-mortgage-input"
      />
      {housingAnnualized && data.monthlyMortgage > 20000 && (
        <div className="p-3 mb-4 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-sm flex gap-2 items-start animate-fade-in">
          <span className="text-xl">⚠️</span>
          <div>
            <strong>High Amount Detected:</strong> Are you entering your <em>total</em> mortgage balance?
            <br />
            Please only enter <strong>ONE month's payment</strong>. The calculator automatically annualizes this for the calculation.
          </div>
        </div>
      )}
      {!housingAnnualized && data.monthlyMortgage > 20000 && (
        <div className="p-3 mb-4 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-sm flex gap-2 items-start animate-fade-in">
          <span className="text-xl">⚠️</span>
          <div>
            <strong>High Amount Detected:</strong> Are you entering your <em>total</em> mortgage balance?
            <br />
            Please only enter <strong>this month's payment</strong>. Only the current month is deducted.
          </div>
        </div>
      )}

      <CurrencyInput
        label="Insurance Expenses"
        description="Home, auto, medical insurance due"
        householdDescription="Combined insurance for you and your spouse"
        isHousehold={isHousehold}
        value={data.insuranceExpenses}
        onChange={(value) => updateData({ insuranceExpenses: value })}
        documentContributions={getDocumentContributionsForField(uploadedDocuments, 'insuranceExpenses')}
        testId="insurance-expenses-input"
      />

      <CurrencyInput
        label="Credit Card Balance"
        description="Total balance due immediately"
        householdDescription="Combined credit card balances for you and your spouse"
        isHousehold={isHousehold}
        value={data.creditCardBalance}
        onChange={(value) => updateData({ creditCardBalance: value })}
        documentContributions={getDocumentContributionsForField(uploadedDocuments, 'creditCardBalance')}
        testId="credit-card-debt-input"
      />

      <CurrencyInput
        label="Unpaid Bills"
        description="Utility, medical, or other bills due"
        householdDescription="Combined unpaid bills for you and your spouse"
        isHousehold={isHousehold}
        value={data.unpaidBills}
        onChange={(value) => updateData({ unpaidBills: value })}
        documentContributions={getDocumentContributionsForField(uploadedDocuments, 'unpaidBills')}
        testId="unpaid-bills-input"
      />

      <CurrencyInput
        label={
          <span className="flex items-center gap-2">
            Student Loan Payments Due
            <WhyTooltip {...fiqhExplanations.studentLoans} />
          </span>
        }
        description="Only current installment, not total balance"
        householdDescription="Combined student loan payments for you and your spouse"
        isHousehold={isHousehold}
        value={data.studentLoansDue}
        onChange={(value) => updateData({ studentLoansDue: value })}
        documentContributions={getDocumentContributionsForField(uploadedDocuments, 'studentLoansDue')}
        testId="student-loans-due-input"
      />
      {data.studentLoansDue > 5000 && (
        <div className="p-3 mb-4 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-sm flex gap-2 items-start animate-fade-in">
          <span className="text-xl">⚠️</span>
          <div>
            <strong>High Amount Detected:</strong> Are you entering your <em>total</em> student loan balance?
            <br />
            Please only enter <strong>ONE month's payment</strong>.{studentLoansAnnualized ? ' The calculator automatically annualizes this for the calculation.' : ' Only the current month is deducted under your methodology.'}
          </div>
        </div>
      )}
    </AssetStepWrapper>
  );
}
