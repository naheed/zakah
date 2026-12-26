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
import { ZakatFormData, defaultFormData, formatCurrency, calculateEmployerPlansZakatable, calculateRetirementZakatable, getRetirementAge, isFirstAccessAssessment } from "@zakatflow/core";
import { ZAKAT_PRESETS } from "@zakatflow/core";
import { DEFAULT_CONFIG } from "@zakatflow/core";
import { retirementContent } from "@/content/steps";
import { AssetStepWrapper } from "../AssetStepWrapper";
import { CurrencyInput } from "../CurrencyInput";
import { UploadedDocument } from "@zakatflow/core";
import { AssetStepProps, getDocumentContributionsForField } from "@/hooks/useDocumentExtraction";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { UKPensions, getUKPensionContent } from "../UKPensions";
import { currencySymbol, getUKPensionTotal, hasUSRetirement, isUK } from "@/lib/region";
import { WhyTooltip } from "../WhyTooltip";
import { getFiqhExplanations } from "@/content/fiqhExplanations";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { ShieldCheck } from "@phosphor-icons/react";

export function RetirementStep({ data, updateData, uploadedDocuments, onDocumentAdded, onRemoveDocument, questionNumber }: AssetStepProps) {
  const effectiveConfig = ZAKAT_PRESETS[data.madhab] || DEFAULT_CONFIG;
  const fiqhExplanations = getFiqhExplanations(effectiveConfig);
  const retirementAge = getRetirementAge(data);
  const isUnder59Half = retirementAge < 59.5;
  const accessible401k = calculateEmployerPlansZakatable(data, effectiveConfig);
  const accessibleIRA = calculateRetirementZakatable(data.traditionalIRABalance, data, effectiveConfig);
  const isHousehold = data.isHousehold;
  const isBradfordMode = data.madhab === 'bradford';
  // Pensions counted by what the fund holds: age, tax and access make no difference
  const isFundShareMode = effectiveConfig.assets.retirement.zakatability === 'underlying_assets';
  const rothContributionsPercent = Math.round((effectiveConfig.assets.retirement.roth_contributions_rate ?? 1) * 100);
  // An employer's plan can be penalty-free before 59½, but an IRA can't
  const { separation_age: separationAge, post_threshold_method: laterMethod, post_threshold_rate: laterRate } = effectiveConfig.assets.retirement;
  const laterPercent = `${Math.round((laterRate ?? 1) * 100)}%`;
  const laterShare = laterMethod === 'proxy_rate' ? `${laterPercent} of market value` : laterMethod === 'full' ? 'the full balance' : 'the balance after tax';
  const leftEmployer = isUnder59Half && !!separationAge && (data.employerSeparationAge ?? 0) >= separationAge;
  const asksFirstAccessYear = (!isUnder59Half || leftEmployer) && !!effectiveConfig.assets.retirement.first_access_method;
  const isFirstAccess = isFirstAccessAssessment(data, effectiveConfig, { employerPlan: true });
  const fundSharePercent = Math.round((effectiveConfig.assets.retirement.unspecified_fund_rate ?? 1) * 100);
  const amountNote = isFundShareMode ? `(${fundSharePercent}% of the balance)` : isFirstAccess ? '(One time, after tax)' : isBradfordMode ? `(${leftEmployer && data.separatedPlanBalance ? 'Only the plan of the employer you left' : laterShare})` : '(After tax/penalty)';
  const showBradfordExempt = isBradfordMode && isUnder59Half;
  const show401kExempt = showBradfordExempt && !leftEmployer;

  // Amounts for the other country stay visible, because they still count after a change of country
  const uk = isUK(data);
  const [hadUSAccounts] = useState(() => hasUSRetirement(data));
  const [hadUKPensions] = useState(() => getUKPensionTotal(data) > 0);
  const showUKPensions = uk || hadUKPensions;
  const showUSAccounts = !uk || hadUSAccounts || hasUSRetirement(data);

  return (
    <AssetStepWrapper
      content={uk ? getUKPensionContent(retirementContent, isFundShareMode) : retirementContent}
      stepId="retirement"
      questionNumber={questionNumber}
      data={data}
      updateData={updateData}
      uploadedDocuments={uploadedDocuments}
      onDocumentAdded={onDocumentAdded}
      onRemoveDocument={onRemoveDocument}
      showUpload={!uk} // Statement reading only knows US retirement accounts
      uploadLabel="Upload Retirement Statement"
      uploadDescription="Auto-fill from your 401(k) or IRA statement"
      householdReminder={uk ? "Include pensions for you and your spouse. Leave out children's pensions." : "Include retirement accounts for you and your spouse. Leave out children's accounts."}
    >
      {showUKPensions && <UKPensions data={data} updateData={updateData} config={effectiveConfig} />}

      {showUSAccounts && (<>
      {uk && <h3 className="font-semibold text-foreground pt-4 border-t border-border">US retirement accounts</h3>}
      {/* Bradford Mode Callout */}
      {isBradfordMode && (
        <div className="flex items-start gap-3 p-4 bg-tertiary/10 border border-tertiary/20 rounded-lg">
          <ShieldCheck weight="duotone" className="w-5 h-5 text-tertiary shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-foreground">Sheikh Joe Bradford Exclusion Rule Active</p>
            <p className="text-sm text-muted-foreground">
              Traditional {leftEmployer ? "IRA" : "401(k)/IRA"} accounts are {isUnder59Half ? (
                <strong className="text-tertiary">fully exempt</strong>
              ) : (
                isFirstAccess ? "counted once on the full balance after tax" : `counted at ${laterShare}`
              )} under this mode.
              {leftEmployer && ` The 401(k) or 403(b) of the employer you left is ${isFirstAccess ? "counted once on the full balance after tax" : `counted at ${laterShare}`}.`}
              {` Roth IRA contributions count at ${rothContributionsPercent}% at any age.`}
            </p>
          </div>
        </div>
      )}

      {!isFundShareMode && (
        <div className="flex flex-col gap-4 p-4 bg-accent rounded-lg">
          <div className="flex items-center justify-between">
            <div>
              <Label className="text-foreground">Are you over 59½?</Label>
              <p className="text-sm text-muted-foreground">No early withdrawal penalty</p>
            </div>
            <Switch
              checked={!isUnder59Half}
              onCheckedChange={(checked) => updateData({
                isOver59Half: checked,
                // An age from a report link would otherwise keep the switch on
                ...(!checked ? { isFirstRetirementAccessYear: false } : {}),
                ...(!checked && data.age >= 59.5 ? { age: defaultFormData.age } : {}),
              })}
              aria-label="Are you over 59 and a half years old"
            />
          </div>

          {isUnder59Half && !!separationAge && (
            <>
              <div className="h-px bg-border/50" />
              <div className="flex items-center justify-between gap-4">
                <div>
                  <Label className="text-foreground">{isHousehold ? "Did you or your spouse leave an employer" : "Did you leave an employer"} at {separationAge} or later?</Label>
                  <p className="text-sm text-muted-foreground">
                    You can then take money out of its 401(k) or 403(b) without the penalty. This doesn't apply to IRAs.
                  </p>
                </div>
                <Switch
                  checked={leftEmployer}
                  onCheckedChange={(checked) => updateData({
                    employerSeparationAge: checked ? separationAge : undefined,
                    ...(!checked ? { isFirstRetirementAccessYear: false, separatedPlanBalance: undefined } : {}),
                  })}
                  aria-label={`Did you leave an employer at ${separationAge} or later`}
                />
              </div>
              {leftEmployer && (
                <CurrencyInput
                  label="How much of your 401(k) or 403(b) is from that employer?"
                  description="Leave this empty if all of it is."
                  householdDescription="Leave this empty if all of it is. Leave out your spouse's plan, unless this applies to them too."
                  isHousehold={isHousehold}
                  value={data.separatedPlanBalance ?? 0}
                  onChange={(value) => updateData({ separatedPlanBalance: value || undefined })}
                />
              )}
            </>
          )}

          {asksFirstAccessYear && (
            <>
              <div className="h-px bg-border/50" />
              <div className="flex items-center justify-between gap-4">
                <div>
                  <Label className="text-foreground">Is this your first Zakat since these accounts became penalty-free?</Label>
                  <p className="text-sm text-muted-foreground">
                    {leftEmployer ? "Usually the year you left." : "Usually the year you turn 59½."} Zakat is due once on the full balance after tax. In later years, turn this off and {laterShare} counts.
                  </p>
                </div>
                <Switch
                  checked={!!data.isFirstRetirementAccessYear}
                  onCheckedChange={(checked) => updateData({ isFirstRetirementAccessYear: checked })}
                  aria-label="First Zakat since retirement accounts became penalty-free"
                />
              </div>
              {isFirstAccess && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Label className="text-foreground">Estimated income tax rate</Label>
                    <span className="text-sm tabular-nums bg-background px-2 py-0.5 rounded border">
                      {Math.round(data.estimatedTaxRate * 100)}%
                    </span>
                  </div>
                  <Slider
                    value={[Math.round(data.estimatedTaxRate * 100)]}
                    onValueChange={(vals) => updateData({ estimatedTaxRate: vals[0] / 100 })}
                    max={60}
                    step={1}
                    aria-label="Estimated income tax rate"
                  />
                  <p className="text-sm text-muted-foreground mt-1.5">
                    Federal and state tax if you withdrew the full balance. Roth earnings are counted without tax.
                  </p>
                </div>
              )}
            </>
          )}

          <div className="h-px bg-border/50" />

          <div className="flex items-center justify-between">
            <div>
              <Label className="text-foreground">Does your employer allow early withdrawal?</Label>
              <p className="text-sm text-muted-foreground">Even if there is a penalty</p>
            </div>
            <Switch
              checked={data.retirementWithdrawalAllowed !== false} // Default to true if undefined
              onCheckedChange={(checked) => updateData({ retirementWithdrawalAllowed: checked })}
              aria-label="Does employer allow early withdrawal"
            />
          </div>

          {data.retirementWithdrawalAllowed !== false && (
            <div className="pt-2 animate-in fade-in slide-in-from-top-2">
              <div className="flex items-center justify-between mb-2">
                <Label className="text-foreground">Withdrawal Limit</Label>
                <span className="text-sm tabular-nums bg-background px-2 py-0.5 rounded border">
                  {Math.round((data.retirementWithdrawalLimit ?? 1) * 100)}%
                </span>
              </div>
              <div className="flex items-center gap-4">
                <Slider
                  value={[(data.retirementWithdrawalLimit ?? 1) * 100]}
                  onValueChange={(vals) => updateData({ retirementWithdrawalLimit: vals[0] / 100 })}
                  max={100}
                  step={5}
                  aria-label="Share of the balance you can withdraw"
                  className="flex-1"
                />
              </div>
              <p className="text-sm text-muted-foreground mt-1.5">
                Percentage of vested balance you can access today
              </p>
            </div>
          )}
        </div>
      )}

      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-foreground">401(k) / 403(b)</h3>
          <WhyTooltip {...(show401kExempt ? fiqhExplanations.bradfordExclusion : fiqhExplanations.retirementAccounts)} />
          {show401kExempt && (
            <Badge variant="secondary" className="text-sm bg-tertiary/15 text-tertiary border-0">
              Exempt
            </Badge>
          )}
        </div>
        <CurrencyInput
          label="Vested Balance"
          description="Exclude unvested employer match"
          householdDescription="Combined vested 401(k) for you and your spouse"
          isHousehold={isHousehold}
          value={data.fourOhOneKVestedBalance}
          onChange={(value) => updateData({ fourOhOneKVestedBalance: value })}
          documentContributions={getDocumentContributionsForField(uploadedDocuments, 'fourOhOneKVestedBalance')}
        />
        {data.fourOhOneKVestedBalance > 0 && (
          <div className="p-3 bg-accent rounded-lg text-sm">
            <span className="text-muted-foreground">Zakatable amount: </span>
            {show401kExempt ? (
              <span className="font-semibold text-tertiary">{currencySymbol(data.currency)}0.00 (Exempt)</span>
            ) : (
              <span className="font-semibold text-primary">{formatCurrency(accessible401k, data.currency)} {amountNote}</span>
            )}
          </div>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-foreground">Traditional IRA</h3>
          {showBradfordExempt && (
            <Badge variant="secondary" className="text-sm bg-tertiary/15 text-tertiary border-0">
              Exempt
            </Badge>
          )}
        </div>
        <CurrencyInput
          label="IRA Balance"
          description="Total Traditional IRA balance"
          householdDescription="Combined Traditional IRA for you and your spouse"
          isHousehold={isHousehold}
          value={data.traditionalIRABalance}
          onChange={(value) => updateData({ traditionalIRABalance: value })}
          documentContributions={getDocumentContributionsForField(uploadedDocuments, 'traditionalIRABalance')}
        />
        {data.traditionalIRABalance > 0 && (
          <div className="p-3 bg-accent rounded-lg text-sm">
            <span className="text-muted-foreground">Zakatable amount: </span>
            {showBradfordExempt ? (
              <span className="font-semibold text-tertiary">{currencySymbol(data.currency)}0.00 (Exempt)</span>
            ) : (
              <span className="font-semibold text-primary">{formatCurrency(accessibleIRA, data.currency)} {amountNote}</span>
            )}
          </div>
        )}
      </div>

      <div className="space-y-3 pt-4 border-t border-border">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-foreground">Roth IRA</h3>
          <WhyTooltip {...fiqhExplanations.rothIRA} />
        </div>
        <CurrencyInput
          label="Contributions (Principal)"
          description={rothContributionsPercent === 100
            ? "Always accessible, fully Zakatable"
            : `Always accessible. ${rothContributionsPercent}% of what you put in is Zakatable.`}
          householdDescription="Combined Roth IRA contributions for you and your spouse"
          isHousehold={isHousehold}
          value={data.rothIRAContributions}
          onChange={(value) => updateData({ rothIRAContributions: value })}
          documentContributions={getDocumentContributionsForField(uploadedDocuments, 'rothIRAContributions')}
        />
        <CurrencyInput
          label="Earnings (Growth)"
          description={showBradfordExempt ? "Exempt under Sheikh Joe Bradford rule" : isFundShareMode ? `${fundSharePercent}% is Zakatable at any age` : isUnder59Half || isBradfordMode ? "Subject to penalty if under 59½" : "No tax or penalty is deducted, if your first Roth IRA is at least 5 years old"}
          householdDescription="Combined Roth IRA earnings for you and your spouse"
          isHousehold={isHousehold}
          value={data.rothIRAEarnings}
          onChange={(value) => updateData({ rothIRAEarnings: value })}
          documentContributions={getDocumentContributionsForField(uploadedDocuments, 'rothIRAEarnings')}
        />
        {data.rothIRAEarnings > 0 && showBradfordExempt && (
          <div className="p-3 bg-accent rounded-lg text-sm">
            <span className="text-muted-foreground">Roth earnings: </span>
            <span className="font-semibold text-tertiary">{currencySymbol(data.currency)}0.00 (Exempt under Sheikh Joe Bradford rule)</span>
          </div>
        )}
      </div>

      <div className="space-y-3 pt-4 border-t border-border">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-foreground">HSA (Health Savings Account)</h3>
          <WhyTooltip {...fiqhExplanations.hsaAccount} />
        </div>
        <CurrencyInput
          label="HSA Balance"
          description={
            isBradfordMode
              ? "Cash HSA is 100% Zakatable (enter long-term invested HSA funds under Passive Investments for the 30% rule). Exclude FSAs and HRAs."
              : "Fully accessible for medical expenses—100% Zakatable. Exclude FSAs and HRAs."
          }
          householdDescription="Combined HSA balances for you and your spouse"
          isHousehold={isHousehold}
          value={data.hsaBalance}
          onChange={(value) => updateData({ hsaBalance: value })}
          documentContributions={getDocumentContributionsForField(uploadedDocuments, 'hsaBalance')}
        />
      </div>
      </>)}
    </AssetStepWrapper>
  );
}
