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

import { ZAKAT_PRESETS, formatCurrency, DEFAULT_CONFIG } from "@zakatflow/core";
import { investmentsContent } from "@/content/steps";
import { getFiqhExplanations } from "@/content/fiqhExplanations";
import { isUK } from "@/lib/region";
import type { AssetStepProps } from "@/hooks/useDocumentExtraction";
import { Input } from "@/components/ui/input";
import { AmountFields } from "../AmountFields";
import { AssetStepWrapper } from "../AssetStepWrapper";

export function InvestmentsStep(props: AssetStepProps) {
  const { data, updateData } = props;
  const uk = isUK(data);
  const config = ZAKAT_PRESETS[data.madhab] ?? DEFAULT_CONFIG;
  const why = getFiqhExplanations(config);
  const { rate } = config.assets.investments.passive_investments;
  // The first explanation is about 30%. Methods that count all or none explain it under the title.
  const sharesWhy = rate === 0.3
    ? { title: why.passiveInvestments.title, explanation: `${why.passiveInvestments.explanation} ${why.thirtyPercentRule.explanation}` }
    : rate > 0 && rate < 1 ? why.thirtyPercentRule : undefined;
  const amountToGiveAway = data.dividends * (data.dividendPurificationPercent / 100);

  return (
    <AssetStepWrapper
      {...props}
      content={investmentsContent}
      stepId="investments"
      uploadLabel="Choose an investment statement"
      householdReminder="Include investment accounts for you and your spouse. Leave out children's accounts."
    >
      <AmountFields
        {...props}
        fields={[
          {
            field: "passiveInvestmentsValue",
            label: "Shares and funds you keep long term",
            help: uk ? "More than a year. Include stocks and shares ISAs. Cash ISAs go under cash." : "Held for more than a year. Bonds and gold funds have their own boxes below.",
            why: sharesWhy,
            testId: "passive-investments-value-input",
          },
          {
            field: "activeInvestments",
            label: uk ? "Shares you bought to resell" : "Shares you trade",
            help: "Held for less than a year to sell for a gain. Include cash in your brokerage account.",
            why: why.activeInvestments,
            testId: "active-investments-input",
          },
          {
            field: "investmentFunds.fixed_income",
            label: "Bonds and bond funds",
            help: "They count in full. Enter the principal, and give any interest away.",
            testId: "fund-fixed_income-input",
          },
          {
            field: "investmentFunds.gold",
            label: "Funds that hold gold",
            help: "They count in full, like gold. Shares in mining companies go with the other shares.",
            testId: "fund-gold-input",
          },
          {
            field: "reitsValue",
            label: "Property funds (REITs)",
            help: "Only funds that own property. Funds that lend money for mortgages (mortgage REITs) earn interest and should be avoided.",
            why: { title: "REITs", explanation: "Equity REITs are zakatable like stocks. Avoid Mortgage REITs (interest-based)." },
          },
          {
            field: "dividends",
            label: "Dividends you still have",
            help: `From this year. Leave them out if they are already in your ${uk ? "current or savings" : "checking or savings"} account.`,
            testId: "dividends-input",
          },
        ]}
      />

      <div className="space-y-1">
        <p className="font-semibold">Do you get shares or options from work?</p>
        <p className="text-muted-foreground">
          Leave out what hasn't vested, because you don't own it yet. Add vested shares, and shares from options you exercised, at today's value.
        </p>
      </div>

      <div className="space-y-2">
        <label htmlFor="dividend-purification" className="block font-semibold text-foreground">Share of dividends that isn't halal</label>
        <div className="flex items-center gap-2">
          <Input
            id="dividend-purification"
            type="number"
            min={0}
            max={100}
            step={0.1}
            value={data.dividendPurificationPercent || ""}
            onChange={(e) => updateData({ dividendPurificationPercent: Math.min(100, Math.max(0, parseFloat(e.target.value) || 0)) })}
            aria-describedby="dividend-purification-help"
            className="h-[52px] w-24 rounded-lg bg-card px-4 text-lg"
          />
          <span className="text-lg text-muted-foreground">%</span>
        </div>
        <p id="dividend-purification-help" className="text-muted-foreground">
          The part a company earned from interest, alcohol or gambling. Give it to charity, separately from your Zakat. Leave it empty if you don't know.
        </p>
        {amountToGiveAway > 0 && <p>{formatCurrency(amountToGiveAway, data.currency)} to give away</p>}
      </div>
    </AssetStepWrapper>
  );
}
