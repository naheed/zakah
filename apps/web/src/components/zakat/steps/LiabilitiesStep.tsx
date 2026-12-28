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

import { ZAKAT_PRESETS, DEFAULT_CONFIG, getCountry } from "@zakatflow/core";
import { liabilitiesContent } from "@/content/steps";
import { getFiqhExplanations } from "@/content/fiqhExplanations";
import type { AssetStepProps } from "@/hooks/useDocumentExtraction";
import { AmountFields } from "../AmountFields";
import { AssetStepWrapper } from "../AssetStepWrapper";

export function LiabilitiesStep(props: AssetStepProps) {
  const { fields } = getCountry(props.data).wording;
  const config = ZAKAT_PRESETS[props.data.madhab] ?? DEFAULT_CONFIG;
  const rules = (config.liabilities.personal_debt?.types ?? {}) as Record<string, string>;
  const why = getFiqhExplanations(config);

  /** Some methods take off a year of a monthly payment. We ask for one month in every method. */
  const isYearly = (kind: string) => rules[kind] === "12_months" || rules[kind] === "full";
  const oneMonth = (kind: string) => isYearly(kind) ? "Enter one month. We take off 12." : "Enter this month's payment. Later ones aren't due yet.";
  const { loans_only_in_hardship: onlyInHardship, exclude_loan_interest: withoutInterest } = config.liabilities.personal_debt;
  const loanHelp = (kind: string) => `${oneMonth(kind)}${withoutInterest ? " Leave out the interest." : ""}`;
  const describeCounted = (counted: string) => `${counted} is taken off, for 12 months`;
  const getWarning = (kind: string, limit: number) => (value: number) =>
    value > limit
      ? `This looks like the full balance. Enter only ${isYearly(kind) ? "one month's" : "this month's"} payment.`
      : undefined;

  return (
    <AssetStepWrapper
      {...props}
      content={liabilitiesContent}
      stepId="liabilities"
      uploadLabel="Choose a card, mortgage or loan statement"
      householdReminder="Include expenses and debts that you and your spouse are responsible for, such as household bills. Leave out debts in a child's name."
    >
      {config.liabilities.personal_debt.surplus_assets_first && (
        <p className="text-muted-foreground">
          Do you own things beyond your needs, such as a second home or car? Set their value against your debts first, and enter only what is left.
        </p>
      )}
      {onlyInHardship && (
        <p className="text-muted-foreground">
          Enter loan payments only if paying Zakat would make them hard to afford.
        </p>
      )}
      <AmountFields
        {...props}
        fields={[
          { field: "creditCardBalance", label: "Credit cards", help: "The full balance.", testId: "credit-card-debt-input" },
          {
            field: "unpaidBills",
            label: "Unpaid bills",
            help: rules.living_expenses === "none" ? "Utilities, medical and other bills that are already due. Costs still to come don't count." : "Utilities, medical and other bills that are due.",
            testId: "unpaid-bills-input",
          },
          {
            field: "monthlyLivingExpenses",
            label: "Monthly living costs",
            help: `Rent, food, utilities, transport. ${isYearly("living_expenses") ? "Enter one month. We take off 12." : "This month only."}`,
            why: why.monthlyLiving,
            describeCounted,
            testId: "monthly-living-expenses-input",
          },
          {
            field: "monthlyMortgage",
            label: "Monthly mortgage payment",
            help: loanHelp("housing"),
            why: why.mortgageDeduction,
            describeCounted,
            getWarning: getWarning("housing", 20_000),
            testId: "monthly-mortgage-input",
          },
          {
            field: "studentLoansDue",
            label: "Monthly student loan payment",
            help: [fields.studentLoansDue?.help, loanHelp("student_loans")].filter(Boolean).join(" "),
            why: why.studentLoans,
            describeCounted,
            getWarning: getWarning("student_loans", 5_000),
            testId: "student-loans-due-input",
          },
          { field: "insuranceExpenses", label: "Insurance due now", help: "Home, car, medical", testId: "insurance-expenses-input" },
        ]}
      />
    </AssetStepWrapper>
  );
}
