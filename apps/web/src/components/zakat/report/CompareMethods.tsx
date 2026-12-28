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

import { useMemo } from "react";
import { type Madhab, ZAKAT_PRESETS, type ZakatFormData } from "@zakatflow/core";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useMetalPrices } from "@/hooks/useMetalPrices";
import { compareMethods, isMissingAmounts } from "@/lib/compareMethods";
import { getDebtConditions } from "@/lib/reportRows";
import { getMethodName, getMethodSummary, MethodKinds } from "../MethodPicker";

interface CompareMethodsProps {
  data: ZakatFormData;
  onChange: (method: Madhab) => void;
  format: (amount: number) => string;
}

/** The Zakat due with each method. Choosing one changes the report. */
export function CompareMethods({ data, onChange, format }: CompareMethodsProps) {
  const { goldPrice, silverPrice } = useMetalPrices();
  const due = useMemo(() => new Map(compareMethods(data, silverPrice, goldPrice).map(({ method, zakatDue }) => [method, zakatDue])), [data, silverPrice, goldPrice]);
  const isIncomplete = useMemo(() => isMissingAmounts(data), [data]);

  return (
    <section className="space-y-2">
      <h2 id="compare-methods" className="text-lg font-semibold text-foreground">Compare methods</h2>
      <p className="text-muted-foreground">
        Follow the scholar, organization or school you trust, not the lowest amount. Choosing another method changes this report.
      </p>
      {isIncomplete && (
        <p className="text-muted-foreground">
          We didn't ask for amounts that your method leaves out. If you have any, the other methods can differ more than this.
        </p>
      )}
      <RadioGroup aria-labelledby="compare-methods" value={data.madhab} onValueChange={(method) => onChange(method as Madhab)} className="gap-0">
        <MethodKinds>{(method) => (
          <label key={method} htmlFor={`compare-${method}`} className="flex min-h-14 cursor-pointer items-start gap-4 border-b border-border py-3">
            <RadioGroupItem value={method} id={`compare-${method}`} className="mt-1 shrink-0" aria-labelledby={`compare-${method}-name compare-${method}-due`} aria-describedby={`compare-${method}-summary`} />
            <span className="grid flex-1 grid-cols-[minmax(0,1fr)_auto] gap-x-4">
              <span id={`compare-${method}-name`} className="block text-foreground">{getMethodName(method)}</span>
              {/* On a phone the text gets the full width, below the name and the amount */}
              <span className="col-span-2 col-start-1 row-start-2 sm:col-span-1">
                <span id={`compare-${method}-summary`} className="block text-sm text-muted-foreground">{getMethodSummary(method)}</span>
                {getDebtConditions(data, ZAKAT_PRESETS[method]).map((text) => <span key={text} className="mt-1 block text-sm text-foreground">{text}</span>)}
              </span>
              <span id={`compare-${method}-due`} className="col-start-2 row-start-1 tabular-nums text-foreground">{format(due.get(method)!)}</span>
            </span>
          </label>
        )}</MethodKinds>
      </RadioGroup>
    </section>
  );
}
