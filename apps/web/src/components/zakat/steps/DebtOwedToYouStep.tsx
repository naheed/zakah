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

import { debtOwedContent } from "@/content/steps";
import type { AssetStepProps } from "@/hooks/useDocumentExtraction";
import { AmountFields } from "../AmountFields";
import { AssetStepWrapper } from "../AssetStepWrapper";

export function DebtOwedToYouStep(props: AssetStepProps) {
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
    </AssetStepWrapper>
  );
}
