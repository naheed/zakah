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

import { useId } from "react";
import { type Madhab, ZAKAT_PRESETS } from "@zakatflow/core";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface MethodPickerProps {
  value: Madhab;
  onChange: (method: Madhab) => void;
}

const METHODS = Object.keys(ZAKAT_PRESETS) as Madhab[];
export const getMethodName = (method: Madhab) => (ZAKAT_PRESETS[method] ?? ZAKAT_PRESETS.bradford).meta.ui_label;
export const getMethodSummary = (method: Madhab) => {
  const { ui_summary, description } = ZAKAT_PRESETS[method].meta;
  return ui_summary ?? description;
};

/** Every method, with what sets it apart */
export function MethodPicker({ value, onChange }: MethodPickerProps) {
  const id = useId();
  return (
    <div className="space-y-2">
      <h2 id={id} className="font-semibold text-foreground">Method</h2>
      <p className="text-muted-foreground">
        Scholars differ on some amounts. Choose the scholar or school you follow. You can compare them in the result.
      </p>
      <RadioGroup aria-labelledby={id} value={value} onValueChange={(method) => onChange(method as Madhab)} className="gap-0">
        {METHODS.map((method) => (
          <label key={method} htmlFor={method} className="flex min-h-14 cursor-pointer items-start gap-4 border-b border-border py-3">
            <RadioGroupItem value={method} id={method} className="mt-1 shrink-0" aria-labelledby={`${method}-name`} aria-describedby={`${method}-summary`} />
            <span>
              <span id={`${method}-name`} className="block text-foreground">{getMethodName(method)}</span>
              <span id={`${method}-summary`} className="block text-sm text-muted-foreground">{getMethodSummary(method)}</span>
            </span>
          </label>
        ))}
      </RadioGroup>
    </div>
  );
}

/** The same choice where there is no room for the list */
export function MethodSelect({ value, onChange }: MethodPickerProps) {
  return (
    <Select value={value} onValueChange={(method) => onChange(method as Madhab)}>
      <SelectTrigger aria-label="Method" className="h-12 bg-card"><SelectValue /></SelectTrigger>
      <SelectContent>
        {METHODS.map((method) => <SelectItem key={method} value={method}>{getMethodName(method)}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
