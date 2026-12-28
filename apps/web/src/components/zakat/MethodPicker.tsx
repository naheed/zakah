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

import { type ReactNode, useId } from "react";
import { type Madhab, ZAKAT_PRESETS, DEFAULT_CONFIG } from "@zakatflow/core";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { METHOD_KINDS } from "@/lib/methods";

interface MethodPickerProps {
  value: Madhab;
  onChange: (method: Madhab) => void;
}

export const getMethodName = (method: Madhab) => (ZAKAT_PRESETS[method] ?? DEFAULT_CONFIG).meta.ui_label;
export const getMethodSummary = (method: Madhab) => {
  const { ui_summary, description } = ZAKAT_PRESETS[method].meta;
  return ui_summary ?? description;
};

/** Every method under the kind it belongs to: a scholar, an organization or a classical school */
export function MethodKinds({ children }: { children: (method: Madhab) => ReactNode }) {
  const id = useId();
  return METHOD_KINDS.map(({ title, description, methods }, index) => (
    <div key={title} role="group" aria-labelledby={`${id}-${index}`} className="pt-4">
      <h3 id={`${id}-${index}`} className="font-semibold text-foreground">{title}</h3>
      <p className="text-sm text-muted-foreground">{description}</p>
      {methods.map(children)}
    </div>
  ));
}

/** Every method, with what sets it apart */
export function MethodPicker({ value, onChange }: MethodPickerProps) {
  const id = useId();
  return (
    <div className="space-y-2">
      <h2 id={id} className="font-semibold text-foreground">Method</h2>
      <p className="text-muted-foreground">
        Scholars differ on some amounts. Choose the scholar, organization or school you follow. You can compare them in the result.
      </p>
      <RadioGroup aria-labelledby={id} value={value} onValueChange={(method) => onChange(method as Madhab)} className="gap-0">
        <MethodKinds>{(method) => (
          <label key={method} htmlFor={method} className="flex min-h-14 cursor-pointer items-start gap-4 border-b border-border py-3">
            <RadioGroupItem value={method} id={method} className="mt-1 shrink-0" aria-labelledby={`${method}-name`} aria-describedby={`${method}-summary`} />
            <span>
              <span id={`${method}-name`} className="block text-foreground">{getMethodName(method)}</span>
              <span id={`${method}-summary`} className="block text-sm text-muted-foreground">{getMethodSummary(method)}</span>
            </span>
          </label>
        )}</MethodKinds>
      </RadioGroup>
    </div>
  );
}

/** The options of a select, under the kind they belong to */
export function MethodOptions() {
  return METHOD_KINDS.map(({ title, methods }) => (
    <SelectGroup key={title}>
      <SelectLabel>{title}</SelectLabel>
      {methods.map((method) => <SelectItem key={method} value={method}>{getMethodName(method)}</SelectItem>)}
    </SelectGroup>
  ));
}

/** The same choice where there is no room for the list */
export function MethodSelect({ value, onChange }: MethodPickerProps) {
  return (
    <Select value={value} onValueChange={(method) => onChange(method as Madhab)}>
      <SelectTrigger aria-label="Method" className="h-12 bg-card"><SelectValue /></SelectTrigger>
      <SelectContent>
        <MethodOptions />
      </SelectContent>
    </Select>
  );
}
