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

import { DEFAULT_CONFIG, ZAKAT_PRESETS } from "@zakatflow/core";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { debtOwedContent } from "@/content/steps";
import { AssetStepWrapper } from "../AssetStepWrapper";
import { CurrencyInput } from "../CurrencyInput";
import { UploadedDocument } from "@zakatflow/core";
import { AssetStepProps, getDocumentContributionsForField } from "@/hooks/useDocumentExtraction";

export function DebtOwedToYouStep({ data, updateData, uploadedDocuments, onDocumentAdded, onRemoveDocument, questionNumber }: AssetStepProps) {
  const isHousehold = data.isHousehold;
  const asksForYears = (ZAKAT_PRESETS[data.madhab] ?? DEFAULT_CONFIG).assets.debts_owed_to_user.bad_debt_past_years;

  return (
    <AssetStepWrapper
      content={debtOwedContent}
      stepId="debt-owed"
      questionNumber={questionNumber}
      data={data}
      updateData={updateData}
      uploadedDocuments={uploadedDocuments}
      onDocumentAdded={onDocumentAdded}
      onRemoveDocument={onRemoveDocument}
      showUpload={false}
      householdReminder="Include debts owed to you and your spouse. Leave out money owed to children."
    >
      <CurrencyInput
        label="Good Debt (Collectible)"
        description="Borrower is willing and able to pay"
        householdDescription="Combined good debt owed to you and your spouse"
        isHousehold={isHousehold}
        value={data.goodDebtOwedToYou}
        onChange={(value) => updateData({ goodDebtOwedToYou: value })}
        documentContributions={getDocumentContributionsForField(uploadedDocuments, 'goodDebtOwedToYou')}
      />
      
      <CurrencyInput
        label="Bad Debt Recovered This Year"
        description="Previously uncollectible debt you actually received"
        householdDescription="Combined recovered debt for you and your spouse"
        isHousehold={isHousehold}
        value={data.badDebtRecovered}
        onChange={(value) => updateData({ badDebtRecovered: value })}
        documentContributions={getDocumentContributionsForField(uploadedDocuments, 'badDebtRecovered')}
      />

      {asksForYears && data.badDebtRecovered > 0 && (
        <div className="space-y-2">
          <Label htmlFor="bad-debt-years" className="text-sm text-foreground">How many years was it owed to you?</Label>
          <Input
            id="bad-debt-years"
            type="number"
            inputMode="numeric"
            min={1}
            max={100}
            step={1}
            value={data.badDebtYears ?? ''}
            placeholder="1"
            onChange={(e) => updateData({ badDebtYears: Math.min(100, Math.max(0, Math.floor(Number(e.target.value)))) || undefined })}
            className="max-w-24"
          />
          <p className="text-sm text-muted-foreground">Count full years, with this one. Your method counts Zakat on this money for each of them, while what is left is above the nisab.</p>
        </div>
      )}
    </AssetStepWrapper>
  );
}
