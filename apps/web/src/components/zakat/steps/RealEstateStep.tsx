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

import { ZAKAT_PRESETS } from "@zakatflow/core";
import { realEstateContent } from "@/content/steps";
import { isFieldUsed } from "@/lib/countedAmounts";
import type { AssetStepProps } from "@/hooks/useDocumentExtraction";
import { AmountFields } from "../AmountFields";
import { AssetStepWrapper } from "../AssetStepWrapper";

export function RealEstateStep(props: AssetStepProps) {
  const landCounts = isFieldUsed(props.data, "landBankingValue");
  const { income_rate: rentRate } = (ZAKAT_PRESETS[props.data.madhab] ?? ZAKAT_PRESETS.bradford).assets.real_estate.rental_property;

  return (
    <AssetStepWrapper
      {...props}
      content={realEstateContent}
      stepId="real-estate"
      showUpload={false}
      householdReminder="Include investment properties owned by you and your spouse. Leave out children's properties."
    >
      <p className="text-muted-foreground">Leave out the home you live in.</p>
      <AmountFields
        {...props}
        fields={[
          {
            field: "rentalPropertyIncome",
            label: rentRate ? "Net rent you received" : "Rent you still have",
            help: rentRate
              ? `After costs. Your method takes ${Math.round(rentRate * 100)}% of rent and 2.5% of cash, so enter your rent here and take it out of your cash. Don't add the value of the property.`
              : "After costs. Leave it out if you already entered it as cash. Don't add the value of the property.",
          },
          { field: "realEstateForSale", label: "Property you plan to sell soon", help: "What it would sell for today." },
          {
            field: "landBankingValue",
            label: "Land you keep for its price to rise",
            help: landCounts ? "What it would sell for today." : "Zakat is due once, when you sell it.",
            why: {
              title: "Land kept as an investment",
              explanation: landCounts
                ? "Land held for capital appreciation (not immediate sale or development) is treated as trade goods under this methodology: pay Zakat annually on market value."
                : "Under this methodology (Simple Zakat Guide, p. 64), inactive/undeveloped land without active sale plans is exempt annually and Zakat is paid once upon sale. Property you are selling now belongs in the box for property you plan to sell soon.",
            },
          },
        ]}
      />
    </AssetStepWrapper>
  );
}
