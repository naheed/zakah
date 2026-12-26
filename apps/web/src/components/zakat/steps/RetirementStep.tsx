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

import { useState } from "react";
import { ZAKAT_PRESETS, defaultFormData, formatCurrency, getRetirementAge, isFirstAccessAssessment } from "@zakatflow/core";
import { retirementContent } from "@/content/steps";
import { getFiqhExplanations } from "@/content/fiqhExplanations";
import { doesAnswerMatter } from "@/lib/countedAmounts";
import { getUKPensionTotal, hasUSRetirement, isUK } from "@/lib/region";
import type { AssetStepProps } from "@/hooks/useDocumentExtraction";
import { Slider } from "@/components/ui/slider";
import { AmountFields } from "../AmountFields";
import { AssetStepWrapper } from "../AssetStepWrapper";
import { CurrencyInput } from "../CurrencyInput";
import { UKPensions, getUKPensionContent } from "../UKPensions";
import { YesNoRow } from "../YesNoRow";

interface PercentRowProps {
  label: string;
  help: string;
  value: number;
  max: number;
  step: number;
  onChange: (share: number) => void;
}

function PercentRow({ label, help, value, max, step, onChange }: PercentRowProps) {
  const percent = Math.round(value * 100);
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-4">
        <p className="font-semibold text-foreground">{label}</p>
        <p className="tabular-nums">{percent}%</p>
      </div>
      <Slider value={[percent]} onValueChange={([next]) => onChange(next / 100)} max={max} step={step} aria-label={label} />
      <p className="text-muted-foreground">{help}</p>
    </div>
  );
}

export function RetirementStep(props: AssetStepProps) {
  const { data, updateData } = props;
  const config = ZAKAT_PRESETS[data.madhab] ?? ZAKAT_PRESETS.bradford;
  const rules = config.assets.retirement;
  const why = getFiqhExplanations(config);
  const isOver59Half = getRetirementAge(data) >= 59.5;
  const waitsForAge = rules.zakatability === "conditional_age";
  const laterRate = `${Math.round((rules.post_threshold_rate ?? 1) * 100)}%`;
  const longTermRate = config.assets.investments.passive_investments.rate;
  const rothPercent = Math.round((rules.roth_contributions_rate ?? 1) * 100);
  const isFirstAccess = isFirstAccessAssessment(data, config);

  // An employer's plan can be penalty-free before 59½, but an IRA can't
  const { separation_age: separationAge } = rules;
  const leftEmployer = !isOver59Half && !!separationAge && (data.employerSeparationAge ?? 0) >= separationAge;
  const isFirstPlanAccess = isFirstAccessAssessment(data, config, { employerPlan: true });

  // Tax-free from 59½, in the methods that take tax off the other accounts
  const isRothUntaxed = isFirstAccess || (isOver59Half && rules.zakatability === "net_accessible");

  // Only questions whose answer changes the result with this method and the other answers
  const sample = { fourOhOneKVestedBalance: 100_000, traditionalIRABalance: 100_000, rothIRAEarnings: 100_000 };
  const canWithdraw = data.retirementWithdrawalAllowed !== false;
  const asksAge = doesAnswerMatter(data, sample, { isOver59Half: true, age: 60 }, { isOver59Half: false, age: 40 });
  const asksWithdrawal = doesAnswerMatter(data, { ...sample, retirementWithdrawalLimit: 1 }, { retirementWithdrawalAllowed: true }, { retirementWithdrawalAllowed: false });

  const asksSeparation = !isOver59Half && !!separationAge
    && doesAnswerMatter({ ...data, separatedPlanBalance: undefined }, sample, { employerSeparationAge: separationAge }, { employerSeparationAge: undefined });

  const describe = (isFirstYear: boolean) => (counted: string, value: number) =>
    rules.zakatability === "underlying_assets" ? `${counted} counts (${Math.round((rules.unspecified_fund_rate ?? 1) * 100)}% of the balance)`
      : isFirstYear ? `${counted} counts. One time, after tax.`
        : waitsForAge && rules.post_threshold_method === "proxy_rate" ? `${counted} counts (${laterRate} of market value)`
          : `${counted} of ${formatCurrency(value, data.currency)} counts, after tax and penalties`;
  const describeCounted = describe(isFirstAccess);
  const describePlan = leftEmployer && data.separatedPlanBalance
    ? (counted: string) => `${counted} counts${waitsForAge ? ". Only the plan of the employer you left counts." : ", after tax and penalties. The plan of the employer you left has no penalty."}`
    : describe(isFirstPlanAccess);

  // Amounts for the other country stay visible, because they still count after a change of country
  const uk = isUK(data);
  const [hadUSAccounts] = useState(() => hasUSRetirement(data));
  const [hadUKPensions] = useState(() => getUKPensionTotal(data) > 0);
  const showUSAccounts = !uk || hadUSAccounts || hasUSRetirement(data);

  return (
    <AssetStepWrapper
      {...props}
      content={uk ? getUKPensionContent(retirementContent, rules.zakatability === "underlying_assets") : retirementContent}
      stepId="retirement"
      showUpload={!uk} // Statement reading only knows US retirement accounts
      uploadLabel="Choose a retirement statement"
      householdReminder={uk ? "Include pensions for you and your spouse. Leave out children's pensions." : "Include retirement accounts for you and your spouse. Leave out children's accounts."}
    >
      {(uk || hadUKPensions) && <UKPensions data={data} updateData={updateData} config={config} />}

      {showUSAccounts && (
        <>
          {uk && <h2 className="pt-6 text-lg font-semibold text-foreground">US retirement accounts</h2>}
          {(asksAge || asksSeparation || asksWithdrawal) && (
            <div className="space-y-4">
              {asksAge && (
                <YesNoRow
                  label="Are you over 59½?"
                  help="After that age you can take the money out without a penalty."
                  checked={isOver59Half}
                  onChange={(checked) => updateData({
                    isOver59Half: checked,
                    // An age from a report link would otherwise keep the switch on
                    ...(!checked ? { isFirstRetirementAccessYear: false } : {}),
                    ...(!checked && data.age >= 59.5 ? { age: defaultFormData.age } : {}),
                  })}
                />
              )}
              {asksSeparation && (
                <YesNoRow
                  label={`Did you${data.isHousehold ? " or your spouse" : ""} leave an employer at ${separationAge} or later?`}
                  help="Money in its 401(k) or 403(b) can then be taken out without a penalty. This doesn't apply to IRAs."
                  checked={leftEmployer}
                  onChange={(checked) => updateData({
                    employerSeparationAge: checked ? separationAge : undefined,
                    ...(!checked ? { isFirstRetirementAccessYear: false, separatedPlanBalance: undefined } : {}),
                  })}
                />
              )}
              {leftEmployer && (
                <CurrencyInput
                  label="How much of your 401(k) or 403(b) is from that employer?"
                  help="Leave this empty if all of it is."
                  value={data.separatedPlanBalance ?? 0}
                  onChange={(value) => updateData({ separatedPlanBalance: value || undefined })}
                />
              )}
              {(isOver59Half || leftEmployer) && !!rules.first_access_method && (
                <YesNoRow
                  label="Is this your first Zakat since then?"
                  help={`Usually the year you ${leftEmployer ? "left" : "turn 59½"}. Zakat is due once on the full balance after tax. In later years, turn this off and ${laterRate} counts.`}
                  checked={!!data.isFirstRetirementAccessYear}
                  onChange={(checked) => updateData({ isFirstRetirementAccessYear: checked })}
                />
              )}
              {isFirstPlanAccess && (
                <PercentRow
                  label="Your income tax rate"
                  help="Federal and state tax if you took out the full balance. Roth earnings are counted without tax."
                  value={data.estimatedTaxRate}
                  max={60}
                  step={1}
                  onChange={(estimatedTaxRate) => updateData({ estimatedTaxRate })}
                />
              )}
              {asksWithdrawal && (
                <YesNoRow
                  label="Does your employer let you take money out early?"
                  help="Answer yes even if there is a penalty."
                  checked={canWithdraw}
                  onChange={(checked) => updateData({ retirementWithdrawalAllowed: checked })}
                />
              )}
              {asksWithdrawal && canWithdraw && (
                <PercentRow
                  label="How much you could take out today"
                  help="The share of your vested balance."
                  value={data.retirementWithdrawalLimit ?? 1}
                  max={100}
                  step={5}
                  onChange={(retirementWithdrawalLimit) => updateData({ retirementWithdrawalLimit })}
                />
              )}
            </div>
          )}

          <p>
            Do you have a 401(k) loan? The money you borrowed is cash now, so count it under cash. The loan doesn't lower your Zakat, because you owe it to yourself.
          </p>

          <AmountFields
            {...props}
            fields={[
              {
                field: "fourOhOneKVestedBalance",
                label: "401(k) or 403(b)",
                help: "Your vested balance. Leave out employer money that hasn't vested.",
                why: waitsForAge && !isOver59Half && !leftEmployer ? why.bradfordExclusion : why.retirementAccounts,
                describeCounted: describePlan,
                testId: "401k-input",
              },
              { field: "traditionalIRABalance", label: "Traditional IRA", help: "The full balance.", describeCounted },
              {
                field: "rothIRAContributions",
                label: "Roth IRA: what you put in",
                help: rothPercent === 100
                  ? "You can take it out at any time, so it counts in full."
                  : `You can take it out at any time. ${rothPercent}% of what you put in counts.`,
                why: why.rothIRA,
              },
              {
                field: "rothIRAEarnings",
                label: "Roth IRA: growth",
                help: `The balance, minus what you put in.${isRothUntaxed ? " No tax or penalty is deducted, if your first Roth IRA is at least 5 years old." : ""}`,
                why: why.rothEarnings,
                describeCounted: isRothUntaxed ? (counted) => `${counted} counts` : describeCounted,
              },
              {
                field: "hsaBalance",
                label: "Health savings account (HSA)",
                help: `Leave out FSAs and HRAs, which belong to your employer.${longTermRate < 1 ? ` Enter HSA money you invested long term under investments, where ${longTermRate ? `${Math.round(longTermRate * 100)}% counts` : "only the dividends count"}.` : ""}`,
                why: why.hsaAccount,
              },
            ]}
          />
        </>
      )}
    </AssetStepWrapper>
  );
}
