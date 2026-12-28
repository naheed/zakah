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

import { illiquidAssetsContent } from "@/content/steps";
import type { AssetStepProps } from "@/hooks/useDocumentExtraction";
import { AmountFields } from "../AmountFields";
import { AssetStepWrapper } from "../AssetStepWrapper";

export function IlliquidAssetsStep(props: AssetStepProps) {
  return (
    <AssetStepWrapper
      {...props}
      content={illiquidAssetsContent}
      stepId="illiquid-assets"
      showUpload={false}
      householdReminder="Include illiquid assets owned by you and your spouse. Leave out children's assets."
    >
      <AmountFields
        {...props}
        fields={[
          { field: "illiquidAssetsValue", label: "Art, antiques and collectibles for sale", help: "Leave out your car, and things you plan to keep." },
          { field: "livestockValue", label: "Livestock for sale", help: "Animals you raise to sell." },
        ]}
      />
    </AssetStepWrapper>
  );
}
