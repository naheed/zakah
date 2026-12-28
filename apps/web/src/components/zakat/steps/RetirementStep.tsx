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
import { type Country, type CountryAccount, COUNTRIES, type ZakatFormData, ZAKAT_PRESETS, answerAge, applyLaw, formatCurrency, getAccounts, getCountry, getEducationCountry, getRetirementAge, isFirstAccessAssessment, DEFAULT_CONFIG } from "@zakatflow/core";
import { retirementContent } from "@/content/steps";
import { getFiqhExplanations } from "@/content/fiqhExplanations";
import { doesAnswerMatter } from "@/lib/countedAmounts";
import { setAmount } from "@/lib/formAmounts";
import { formatAge, getAccountField, hasAccountsIn } from "@/lib/region";
import { type AssetStepProps, getFieldsForStep } from "@/hooks/useDocumentExtraction";
import { Slider } from "@/components/ui/slider";
import { type AmountFieldSpec, AmountFields } from "../AmountFields";
import { AssetStepWrapper } from "../AssetStepWrapper";
import { CurrencyInput } from "../CurrencyInput";
import { FundPensions } from "../FundPensions";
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
  const config = ZAKAT_PRESETS[data.madhab] ?? DEFAULT_CONFIG;
  const own = getCountry(data);
  // Accounts in another country stay visible, because they still count after a move
  const [before] = useState(() => COUNTRIES.filter(country => hasAccountsIn(country, data)));
  const countries = [own, ...COUNTRIES.filter(country => country !== own && (before.includes(country) || hasAccountsIn(country, data)))];
  const readable = getFieldsForStep("retirement") as string[];

  return (
    <AssetStepWrapper
      {...props}
      content={retirementContent}
      stepId="retirement"
      showUpload={own.retirement.accounts.some(account => readable.includes(getAccountField(own, account)))} // Statement reading only knows some accounts
      uploadLabel="Choose a retirement statement"
      householdReminder={own.retirement.household_reminder}
    >
      {countries.map(country => (
        <div key={country.meta.code} className="space-y-6">
          {country !== own && <h2 className="pt-6 text-lg font-semibold text-foreground">{country.retirement.name}</h2>}
          {getAccounts(country, "fund_pension").length > 0 && <FundPensions data={data} updateData={updateData} config={config} country={country} />}
          {getAccounts(country, "locked", "contributions", "growth", "open").length > 0 && <CountryAccounts {...props} country={country} />}
        </div>
      ))}
    </AssetStepWrapper>
  );
}

/** The questions and boxes for the accounts of one country, under its law */
function CountryAccounts({ country, ...props }: AssetStepProps & { country: Country }) {
  const { data, updateData } = props;
  const config = applyLaw(ZAKAT_PRESETS[data.madhab] ?? DEFAULT_CONFIG, country);
  const rules = config.assets.retirement;
  const why = getFiqhExplanations(config, country);
  const { note, tax_help: taxHelp, accounts } = country.retirement;
  // A country without accounts that open at an age has no law, and none of these questions
  const openAge = country.retirement.law?.penalty_free_age ?? 0;
  const age = formatAge(openAge);
  const isOverAge = getRetirementAge(data) >= openAge;
  const waitsForAge = rules.zakatability === "conditional_age";
  const laterRate = `${Math.round((rules.post_threshold_rate ?? 1) * 100)}%`;
  const longTermRate = config.assets.investments.passive_investments.rate;
  const contributionsPercent = Math.round((rules.roth_contributions_rate ?? 1) * 100);
  const isFirstAccess = isFirstAccessAssessment(data, config);

  // An employer's plan can be penalty-free before that age, but no other account can
  const { separation_age: separationAge } = rules;
  const plans = getAccounts(country, "locked").filter(account => account.employer_plan);
  const planNames = plans.map(({ label }) => label).join(" or ");
  const otherAccounts = getAccounts(country, "locked").filter(account => !account.employer_plan);
  const leftEmployer = plans.length > 0 && !isOverAge && !!separationAge && (data.employerSeparationAge ?? 0) >= separationAge;
  const isFirstPlanAccess = isFirstAccess || (plans.length > 0 && isFirstAccessAssessment(data, config, { employerPlan: true }));

  // Tax-free from an age, in the methods that take tax off the other accounts
  const isGrowthUntaxed = isFirstAccess || (getRetirementAge(data) >= (rules.roth_earnings_tax_free_age ?? 0) && rules.zakatability === "net_accessible");

  // Only questions whose answer changes the result with this method and the other answers
  const sample = getAccounts(country, "locked", "growth").reduce<Partial<ZakatFormData>>((form, account) =>
    ({ ...form, ...setAmount({ ...data, ...form }, getAccountField(country, account), 100_000) }), {});
  const canWithdraw = data.retirementWithdrawalAllowed !== false;
  const asksAge = openAge > 0 && doesAnswerMatter(data, sample, { isOver59Half: false, age: openAge }, { isOver59Half: false, age: openAge - 1 });
  const asksWithdrawal = doesAnswerMatter(data, { ...sample, retirementWithdrawalLimit: 1 }, { retirementWithdrawalAllowed: true }, { retirementWithdrawalAllowed: false });
  const asksSeparation = plans.length > 0 && !isOverAge && !!separationAge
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

  // The plan that the form holds is from one country
  const education = country === getEducationCountry(data) ? country.education_savings : undefined;
  const educationRule = config.assets.education_savings;
  const asksGrowth = education && data.educationSavings > 0
    && doesAnswerMatter(data, {}, { educationSavingsGrowth: data.educationSavings }, { educationSavingsGrowth: 0 });
  const educationSpec: AmountFieldSpec[] = education ? [{
    field: "educationSavings",
    label: education.label,
    help: education.help,
    testId: "education-savings-input",
    // Without a rule it is still asked for, because the result then says what it leaves out
    isReminder: !educationRule,
    getWarning: (value) => !educationRule && value > 0 ? "We found no ruling on this for your method. It will be left out, and your result will be a subtotal. Ask a scholar." : undefined,
    describeCounted: (counted, value) => `${counted} of ${formatCurrency(value, data.currency)} counts, after tax and the penalty on the growth`,
  }] : [];

  /** What the box of an account says, by its kind */
  const getSpec = (account: CountryAccount): Pick<AmountFieldSpec, "help" | "why" | "describeCounted"> => {
    switch (account.kind) {
      case "locked": return {
        help: account.help,
        // The same reason for all of them, so only the first one gives it
        why: account.id !== getAccounts(country, "locked")[0].id ? undefined : waitsForAge && !isOverAge && !leftEmployer ? why.beforeAccess : why.retirementAccounts,
        describeCounted: account.employer_plan ? describePlan : describeCounted,
      };
      case "contributions": return {
        help: [account.help, contributionsPercent === 100
          ? "You can take it out at any time, so it counts in full."
          : `You can take it out at any time. ${contributionsPercent}% of what you put in counts.`].filter(Boolean).join(" "),
        why: why.rothIRA,
      };
      case "growth": return {
        help: [account.help, isGrowthUntaxed && `No tax or penalty is deducted${account.tax_free_condition ? `, ${account.tax_free_condition}` : ""}.`].filter(Boolean).join(" "),
        why: why.rothEarnings,
        describeCounted: isGrowthUntaxed ? (counted) => `${counted} counts` : describeCounted,
      };
      default: return {
        help: [account.help, longTermRate < 1 && `Enter money in it that you invested long term under investments, where ${longTermRate ? `${Math.round(longTermRate * 100)}% counts` : "only the dividends count"}.`].filter(Boolean).join(" "),
        why: account.why_open ? why.openAccount : undefined,
      };
    }
  };

  return (
    <>
      {(asksAge || asksSeparation || asksWithdrawal) && (
        <div className="space-y-4">
          {asksAge && (
            <YesNoRow
              label={`Are you over ${age}?`}
              help={`After that age you can take the money out${rules.penalty_rate === 1 ? "" : " without a penalty"}.`}
              checked={isOverAge}
              onChange={(checked) => updateData(answerAge(data, openAge, checked))}
            />
          )}
          {asksSeparation && (
            <YesNoRow
              label={`Did you${data.isHousehold ? " or your spouse" : ""} leave an employer at ${separationAge} or later?`}
              help={`Money in its ${planNames} can then be taken out without a penalty.${otherAccounts.length ? ` This doesn't apply to ${otherAccounts.map(account => account.in_a_sentence).join(" or ")}.` : ""}`}
              checked={leftEmployer}
              onChange={(checked) => updateData({
                employerSeparationAge: checked ? separationAge : undefined,
                ...(!checked ? { isFirstRetirementAccessYear: false, separatedPlanBalance: undefined } : {}),
              })}
            />
          )}
          {leftEmployer && (
            <CurrencyInput
              label={`How much of your ${planNames} is from that employer?`}
              help="Leave this empty if all of it is."
              value={data.separatedPlanBalance ?? 0}
              onChange={(value) => updateData({ separatedPlanBalance: value || undefined })}
            />
          )}
          {(isOverAge || leftEmployer) && !!rules.first_access_method && (
            <YesNoRow
              label="Is this your first Zakat since then?"
              help={`Usually the year you ${leftEmployer ? "left" : `turn ${age}`}. Zakat is due once on the full balance after tax. In later years, turn this off and ${laterRate} counts.`}
              checked={!!data.isFirstRetirementAccessYear}
              onChange={(checked) => updateData({ isFirstRetirementAccessYear: checked })}
            />
          )}
          {isFirstPlanAccess && (
            <PercentRow
              label="Your income tax rate"
              help={taxHelp ?? "The tax if you took out the full balance."}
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

      {note && !getAccounts(country, "fund_pension").length && <p>{note}</p>}

      <AmountFields
        {...props}
        fields={[...accounts.filter(({ kind }) => kind !== "fund_pension").map(account => ({
          field: getAccountField(country, account),
          label: account.label,
          testId: `${account.id}-input`,
          ...getSpec(account),
        })), ...educationSpec]}
      />
      {asksGrowth && (
        <CurrencyInput
          label={education.growth.label}
          help={education.growth.help}
          value={data.educationSavingsGrowth ?? 0}
          onChange={(value) => updateData({ educationSavingsGrowth: value || undefined })}
          note={(data.educationSavingsGrowth ?? 0) > data.educationSavings && <span role="status" className="font-semibold text-tertiary">This is more than the balance of the plan.</span>}
          testId="education-savings-growth-input"
        />
      )}
    </>
  );
}
