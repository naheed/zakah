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

import { FundType, formatCurrency } from "@zakatflow/core";
import { MADHAB_RULES } from "@zakatflow/core";
import { investmentsContent } from "@/content/steps";
import { AssetStepWrapper } from "../AssetStepWrapper";
import { isUK } from "@/lib/region";
import { CurrencyInput } from "../CurrencyInput";
import { WhyTooltip } from "../WhyTooltip";
import { getFiqhExplanations } from "@/content/fiqhExplanations";
import { ZAKAT_PRESETS } from "@zakatflow/core";
import { UploadedDocument } from "@zakatflow/core";
import { AssetStepProps, getDocumentContributionsForField } from "@/hooks/useDocumentExtraction";
import { setAmount } from "@/lib/formAmounts";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const FUNDS = [
  {
    type: "fixed_income",
    label: "Bonds and bond funds",
    description: "Enter the principal. Give any interest away instead of counting it.",
  },
  {
    type: "gold",
    label: "Funds that hold gold",
    description: "Funds backed by physical gold. Shares in mining companies are ordinary shares.",
  },
] as const satisfies readonly { type: FundType; label: string; description: string }[];

export function InvestmentsStep({ data, updateData, uploadedDocuments, onDocumentAdded, onRemoveDocument, questionNumber }: AssetStepProps) {
  // Use MADHAB_RULES for passive investment rate
  // Balanced: 30% (underlying zakatable assets proxy)
  // Hanafi/Maliki/Shafii/Hanbali: 100% (full market value)
  const passiveRate = MADHAB_RULES[data.madhab].passiveInvestmentRate;
  const passiveZakatable = data.passiveInvestmentsValue * passiveRate;

  const purificationAmount = data.dividends * (data.dividendPurificationPercent / 100);
  const isHousehold = data.isHousehold;
  const config = ZAKAT_PRESETS[data.madhab] || ZAKAT_PRESETS['bradford'];
  const { fund_rates } = config.assets.investments;
  const fiqhExplanations = getFiqhExplanations(config);

  return (
    <AssetStepWrapper
      content={investmentsContent}
      stepId="investments"
      questionNumber={questionNumber}
      data={data}
      updateData={updateData}
      uploadedDocuments={uploadedDocuments}
      onDocumentAdded={onDocumentAdded}
      onRemoveDocument={onRemoveDocument}
      uploadLabel="Upload Brokerage Statement"
      uploadDescription="Auto-fill from your investment statement"
      householdReminder="Include investment accounts for you and your spouse. Leave out children's accounts."
    >
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-foreground">Active Investments (Trading)</h3>
          <WhyTooltip {...fiqhExplanations.activeInvestments} />
        </div>
        <CurrencyInput
          label={isUK(data) ? "Shares bought to resell" : "Stocks held for trading"}
          description="Short-term holdings (<365 days) for capital gain. Include brokerage cash."
          householdDescription="Combined short-term holdings for you and your spouse"
          isHousehold={isHousehold}
          value={data.activeInvestments}
          onChange={(value) => updateData({ activeInvestments: value })}
          documentContributions={getDocumentContributionsForField(uploadedDocuments, 'activeInvestments')}
          testId="active-investments-input"
        />

        {/* RSU/Stock Options Clarification */}
        <div className="p-3 rounded-lg bg-tertiary/10 border border-tertiary/30">
          <p className="text-sm text-foreground font-semibold mb-1">Have RSUs or Stock Options?</p>
          <p className="text-sm text-muted-foreground">
            <strong>Unvested RSUs/options:</strong> Not zakatable — you don't own them yet.<br />
            <strong>Vested RSUs:</strong> Include the current market value above.<br />
            <strong>Exercised options:</strong> Include shares owned in your totals.
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-foreground">Passive Investments (Long-Term)</h3>
          <WhyTooltip {...fiqhExplanations.passiveInvestments} />
        </div>
        <CurrencyInput
          label={isUK(data) ? "Shares and funds held long term" : "Stocks held long-term"}
          description={isUK(data) ? "Include stocks and shares ISAs. Cash ISAs go under Cash. Bonds and gold funds have their own boxes below." : "Buy-and-hold investments (>365 days). Bonds and gold funds have their own boxes below."}
          householdDescription={isUK(data) ? "Combined long-term investments, with stocks and shares ISAs" : "Combined long-term investments for you and your spouse"}
          isHousehold={isHousehold}
          value={data.passiveInvestmentsValue}
          onChange={(value) => updateData({ passiveInvestmentsValue: value })}
          documentContributions={getDocumentContributionsForField(uploadedDocuments, 'passiveInvestmentsValue')}
          testId="passive-investments-value-input"
        />

        {data.passiveInvestmentsValue > 0 && (
          <div className="p-4 bg-accent rounded-lg">
            <p className="text-sm text-muted-foreground mb-1">
              Zakatable Amount ({Math.round(passiveRate * 100)}% rule)
            </p>
            <p className="text-lg font-semibold text-primary">
              {formatCurrency(passiveZakatable, data.currency)}
            </p>
          </div>
        )}

        {FUNDS.map(({ type, label, description }) => {
          const value = data.investmentFunds?.[type] ?? 0;
          const rate = fund_rates?.[type] ?? passiveRate;
          return (
            <div key={type} className="space-y-3">
              <CurrencyInput
                label={label}
                description={description}
                householdDescription={`${description} Include your spouse's.`}
                isHousehold={isHousehold}
                value={value}
                onChange={(amount) => updateData(setAmount(data, `investmentFunds.${type}`, amount))}
                documentContributions={getDocumentContributionsForField(uploadedDocuments, `investmentFunds.${type}`)}
                testId={`fund-${type}-input`}
              />
              {value > 0 && (
                <div className="p-3 bg-accent rounded-lg text-sm">
                  <span className="text-muted-foreground">Zakatable amount: </span>
                  <span className="font-semibold text-primary">{formatCurrency(value * rate, data.currency)} ({Math.round(rate * 100)}% of the value)</span>
                </div>
              )}
            </div>
          );
        })}

        {/* REITs Section */}
        <CurrencyInput
          label={
            <span className="flex items-center gap-2">
              REITs (Real Estate Investment Trusts)
              <WhyTooltip
                title="REITs"
                explanation="Equity REITs are zakatable like stocks. Avoid Mortgage REITs (interest-based)."
              />
            </span>
          }
          description="Market value of Equity REIT shares only"
          householdDescription="Combined REITs for you and your spouse"
          isHousehold={isHousehold}
          value={data.reitsValue}
          onChange={(value) => updateData({ reitsValue: value })}
          documentContributions={getDocumentContributionsForField(uploadedDocuments, 'reitsValue')}
        />

        {data.reitsValue > 0 && (
          <div className="p-3 rounded-lg bg-tertiary/10 border border-tertiary/30">
            <p className="text-sm text-muted-foreground">
              <strong>⚠️ Shariah Note:</strong> Ensure your REITs are Equity REITs (property ownership).
              Mortgage REITs are interest-based and should be avoided.
            </p>
          </div>
        )}
      </div>

      <div className="space-y-3 pt-4 border-t border-border">
        <h3 className="font-semibold text-foreground">Dividends & Purification</h3>

        <CurrencyInput
          label="Dividends Received"
          description={`Total dividends this year (don't double-count if in ${isUK(data) ? "current/savings accounts" : "checking/savings"})`}
          householdDescription="Combined dividends for you and your spouse"
          isHousehold={isHousehold}
          value={data.dividends}
          onChange={(value) => updateData({ dividends: value })}
          documentContributions={getDocumentContributionsForField(uploadedDocuments, 'dividends')}
          testId="dividends-input"
        />

        <div className="space-y-2">
          <Label htmlFor="dividend-purification" className="text-sm text-foreground">Purification % (Non-Halal Income)</Label>
          <Input
            id="dividend-purification"
            type="number"
            min={0}
            max={100}
            step={0.1}
            value={data.dividendPurificationPercent || 0}
            onChange={(e) => updateData({ dividendPurificationPercent: Math.min(100, Math.max(0, parseFloat(e.target.value) || 0)) })}
            className="max-w-24"
          />
          <p className="text-sm text-muted-foreground">% from impermissible sources (interest, alcohol, etc.)</p>
        </div>

        {purificationAmount > 0 && (
          <div className="p-4 bg-destructive/10 border border-destructive/30 rounded-lg">
            <p className="text-sm text-muted-foreground mb-1">Amount to Purify</p>
            <p className="text-lg font-semibold text-destructive">
              {formatCurrency(purificationAmount, data.currency)}
            </p>
          </div>
        )}
      </div>
    </AssetStepWrapper>
  );
}
