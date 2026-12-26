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
import { debtOwedContent } from "@/content/steps";
import type { AssetStepProps } from "@/hooks/useDocumentExtraction";
import { AmountFields } from "../AmountFields";
import { AssetStepWrapper } from "../AssetStepWrapper";

export function DebtOwedToYouStep(props: AssetStepProps) {
  const { data, updateData } = props;
  const asksForYears = (ZAKAT_PRESETS[data.madhab] ?? DEFAULT_CONFIG).assets.debts_owed_to_user.bad_debt_past_years;

  return (
    <AssetStepWrapper
      {...props}
      content={debtOwedContent}
      stepId="debt-owed"
      showUpload={false}
      householdReminder="Include debts owed to you and your spouse. Leave out money owed to children."
    >
      <AmountFields
        {...props}
        fields={[
          {
            field: "goodDebtOwedToYou",
            label: "Money you expect to get back",
            help: "The borrower is willing and able to pay. Leave out a loan you decided to forgive.",
          },
          {
            field: "badDebtRecovered",
            label: "Old debts repaid to you this year",
            help: "Money you had given up on, and then received.",
          },
        ]}
      />

      {asksForYears && data.badDebtRecovered > 0 && (
        <div className="space-y-2">
          <label htmlFor="bad-debt-years" className="block font-semibold text-foreground">How many years was it owed to you?</label>
          <Input
            id="bad-debt-years"
            type="number"
            inputMode="numeric"
            min={1}
            max={100}
            step={1}
            value={data.badDebtYears ?? ""}
            onChange={(e) => updateData({ badDebtYears: Math.min(100, Math.max(0, Math.floor(Number(e.target.value)))) || undefined })}
            aria-describedby="bad-debt-years-help"
            className="h-[52px] w-24 rounded-lg bg-card px-4 text-lg"
          />
          <p id="bad-debt-years-help" className="text-muted-foreground">
            Count full years, with this one. Zakat is due for each of them while what is left is above the nisab. If you leave it empty, we count one year.
          </p>
        </div>
      )}
    </AssetStepWrapper>
  );
}
