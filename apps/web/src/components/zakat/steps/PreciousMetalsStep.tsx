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
import { ZAKAT_PRESETS } from "@zakatflow/core";
import { preciousMetalsContent } from "@/content/steps";
import { getFiqhExplanations } from "@/content/fiqhExplanations";
import { useMetalPrices } from "@/hooks/useMetalPrices";
import type { AssetStepProps } from "@/hooks/useDocumentExtraction";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AmountFields, type AmountFieldSpec } from "../AmountFields";
import { AssetStepWrapper } from "../AssetStepWrapper";
import { BackupPricesNotice } from "../BackupPricesNotice";
import { WeightConverter } from "../WeightConverter";

export function PreciousMetalsStep(props: AssetStepProps) {
  const { goldPrice, silverPrice } = useMetalPrices();
  const [isByWeight, setIsByWeight] = useState(true);
  const config = ZAKAT_PRESETS[props.data.madhab] ?? ZAKAT_PRESETS.bradford;
  const why = getFiqhExplanations(config);
  const jewelryCounts = config.assets.precious_metals.jewelry.zakatable;
  const [excessive] = preciousMetalsContent.tips!;

  const fields: (AmountFieldSpec & { price: number })[] = [
    {
      field: "goldInvestmentValue",
      label: "Gold coins and bars",
      help: jewelryCounts ? undefined : "Also add gold jewelry you bought as an investment, or have more of than is customary. Only the gold counts, not stones or craftsmanship.",
      why: jewelryCounts ? undefined : { title: excessive.summary, explanation: `${excessive.details} Source: ${excessive.source}` },
      price: goldPrice,
      testId: "gold-investment-input",
    },
    {
      field: "goldJewelryValue",
      label: "Gold jewelry",
      help: "Only the gold counts, not stones or craftsmanship.",
      why: why.goldSilver,
      price: goldPrice,
      testId: "gold-jewelry-input",
    },
    {
      field: "silverInvestmentValue",
      label: "Silver coins and bars",
      help: jewelryCounts ? undefined : "Also add silver jewelry you bought as an investment, or have more of than is customary.",
      price: silverPrice,
      testId: "silver-investment-input",
    },
    { field: "silverJewelryValue", label: "Silver jewelry", help: "Only the silver counts.", why: why.jewelryExemption, price: silverPrice, testId: "silver-jewelry-input" },
  ];

  return (
    <AssetStepWrapper
      {...props}
      content={preciousMetalsContent}
      stepId="precious-metals"
      showUpload={false}
      householdReminder="Include gold and silver owned by you and your spouse. Leave out children's gold and silver."
    >
      <Tabs value={isByWeight ? "weight" : "value"} onValueChange={(mode) => setIsByWeight(mode === "weight")}>
        <TabsList className="grid h-12 w-full grid-cols-2">
          <TabsTrigger value="weight" className="h-10">By weight</TabsTrigger>
          <TabsTrigger value="value" className="h-10">By value</TabsTrigger>
        </TabsList>
        <TabsContent value="weight" className="mt-6 space-y-6">
          <BackupPricesNotice />
          <AmountFields
            {...props}
            fields={fields.map(({ price, ...spec }) => ({
              ...spec,
              render: (value, onChange) => (
                <WeightConverter label={spec.label} help={spec.help} why={spec.why} pricePerOunce={price} value={value} onChange={onChange} />
              ),
            }))}
          />
        </TabsContent>
        <TabsContent value="value" className="mt-6 space-y-6">
          <AmountFields {...props} fields={fields} />
        </TabsContent>
      </Tabs>
    </AssetStepWrapper>
  );
}
