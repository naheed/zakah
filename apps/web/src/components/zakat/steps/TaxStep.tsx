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

import { taxContent } from "@/content/steps";
import type { AssetStepProps } from "@/hooks/useDocumentExtraction";
import { AmountFields } from "../AmountFields";
import { AssetStepWrapper } from "../AssetStepWrapper";

export function TaxStep(props: AssetStepProps) {
  return (
    <AssetStepWrapper
      {...props}
      content={taxContent}
      stepId="tax"
      showUpload={false}
      householdReminder="Include taxes that you and your spouse owe. Leave out children's taxes."
    >
      <AmountFields
        {...props}
        fields={[
          { field: "propertyTax", label: "Property tax due now", help: "Leave out tax you expect to owe later." },
          { field: "lateTaxPayments", label: "Late tax and fines" },
        ]}
      />
    </AssetStepWrapper>
  );
}
