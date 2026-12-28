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
import { liquidAssetsContent } from "@/content/steps";
import { getFiqhExplanations } from "@/content/fiqhExplanations";
import type { AssetStepProps } from "@/hooks/useDocumentExtraction";
import { AmountFields } from "../AmountFields";
import { AssetStepWrapper } from "../AssetStepWrapper";

export function LiquidAssetsStep(props: AssetStepProps) {
  const { currency, wording: { fields } } = getCountry(props.data);
  const why = getFiqhExplanations(ZAKAT_PRESETS[props.data.madhab] ?? DEFAULT_CONFIG);

  return (
    <AssetStepWrapper
      {...props}
      content={liquidAssetsContent}
      stepId="liquid-assets"
      uploadLabel="Choose a bank statement"
      householdReminder="Include accounts for you and your spouse. Leave out children's accounts. Children are encouraged to work out their own Zakat separately."
    >
      <AmountFields
        {...props}
        fields={[
          {
            field: "checkingAccounts",
            label: fields.checkingAccounts.label,
            help: "All of them together. You can type a sum, such as 1000 + 500.",
            why: why.checkingAccounts,
            testId: "checking-accounts-input",
          },
          {
            field: "savingsAccounts",
            label: "Savings accounts",
            help: fields.savingsAccounts.help,
            testId: "savings-accounts-input",
          },
          { field: "cashOnHand", label: "Cash at home or in your wallet", testId: "cash-on-hand-input" },
          {
            field: "digitalWallets",
            label: "Payment apps",
            help: fields.digitalWallets.help,
            testId: "digital-wallets-input",
          },
          {
            field: "foreignCurrency",
            label: "Foreign currency",
            help: `In ${currency.name}, at today's rate`,
            testId: "foreign-currency-input",
          },
          {
            field: "interestEarned",
            label: "Interest you earned this year",
            help: "Zakat isn't due on it. Give it to charity, separately from your Zakat. We'll remind you.",
            why: why.interestEarned,
            isReminder: true,
            testId: "interest-earned-input",
          },
        ]}
      />
    </AssetStepWrapper>
  );
}
