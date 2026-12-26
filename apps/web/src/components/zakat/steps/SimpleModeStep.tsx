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

import { getUKPensionTotal, hasUSRetirement, isUK } from "@/lib/region";
import { SubtotalNotice } from "../SubtotalNotice";
import { useEffect, useState } from "react";
import { calculateZakat, getRetirementAge } from "@zakatflow/core";
import type { AssetStepProps } from "@/hooks/useDocumentExtraction";
import { CurrencyInput } from "../CurrencyInput";
import { FillIn } from "../FillIn";
import {
  SimpleModeInput,
  getMissingCategoryFlags,
  getSimpleModeUpdates,
  getSimpleModeValue,
  simpleModeInputs,
} from "@/lib/simpleMode";

const simpleSections: {
  id: string;
  title: string;
  inputs: SimpleModeInput[];
}[] = [
  {
    id: 'cash',
    title: 'Cash and bank accounts',
    inputs: simpleModeInputs.cash,
  },
  {
    id: 'investments',
    title: 'Investments and retirement',
    inputs: simpleModeInputs.investments,
  },
  {
    id: 'gold',
    title: 'Gold and silver',
    inputs: simpleModeInputs.metals,
  },
  {
    id: 'debts',
    title: 'What you owe',
    inputs: simpleModeInputs.debts,
  },
];

export function SimpleModeStep(props: AssetStepProps) {
  const { data, updateData } = props;
  // Data saved before the flags were set here, or carried over from detailed mode, can hold
  // amounts whose category is off. They show in the boxes, so they need to count.
  const missingFlags = getMissingCategoryFlags(data);
  const hasMissingFlags = Object.keys(missingFlags).length > 0;
  useEffect(() => {
    if (hasMissingFlags) updateData(getMissingCategoryFlags(data));
  }, [hasMissingFlags, data, updateData]);

  // Same engine as the results page, so the two always agree
  const { unassessedAssets } = calculateZakat({ ...data, ...missingFlags });

  const getDescription = (input: SimpleModeInput) =>
    input.id === 'retirement' && getRetirementAge(data) < 59.5
      ? `${input.description}. Assumes you are under 59½.`
      : input.description;

  // US retirement amounts stay visible, because they still count after a change of country
  const [hadUSAccounts] = useState(() => hasUSRetirement(data));
  const isShown = (input: SimpleModeInput) => input.id !== 'retirement' || !isUK(data) || hadUSAccounts;
  const pensionTotal = getUKPensionTotal(data);
  const [hadUKPensions] = useState(pensionTotal > 0);

  return (
    <div className="max-w-xl">
      <h1 className="text-xl font-semibold text-foreground">Quick estimate</h1>
      <p className="mb-8 mt-2 text-muted-foreground">
        Enter rough totals. Leave a box empty if you have none. For an exact amount, go back and tick what you have.
      </p>
      {!isUK(data) && (
        <div className="mb-8">
          <FillIn {...props} openLabel="Fill in from a statement or bank" />
        </div>
      )}
      <div className="space-y-12">
        {simpleSections.map((section) => (
          <section key={section.id} className="space-y-6">
            <h2 className="text-lg font-semibold text-foreground">{section.title}</h2>
            {section.inputs.filter(isShown).map(input => (
              <CurrencyInput
                key={input.id}
                label={input.label}
                help={getDescription(input)}
                value={getSimpleModeValue(data, input)}
                onChange={(value) => updateData(getSimpleModeUpdates(data, input, value))}
                testId={`simple-${input.id}-input`}
              />
            ))}
            {section.id === 'investments' && (isUK(data) || hadUKPensions) && (
              <CurrencyInput
                label="UK pensions"
                help="Workplace and personal pensions, counted as share funds. For other types of fund, go back and tick Pensions."
                value={pensionTotal}
                onChange={(value) => updateData({ pensionFunds: { equity: value } })}
                testId="simple-uk-pensions-input"
              />
            )}
          </section>
        ))}
        <SubtotalNotice items={unassessedAssets} currency={data.currency} />
      </div>
    </div>
  );
}
