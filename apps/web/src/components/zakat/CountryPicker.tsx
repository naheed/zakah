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
import { Madhab, ZAKAT_PRESETS, ZakatFormData } from "@zakatflow/core";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { trackEvent, AnalyticsEvents } from "@/lib/analytics";
import { COUNTRIES, currencySymbol, hasAmounts, isUK } from "@/lib/region";

interface CountryPickerProps {
  data: ZakatFormData;
  updateData: (updates: Partial<ZakatFormData>) => void;
  className?: string;
}

/** Sets the currency and account names. The methodology stays the person's own choice. */
export function CountryPicker({ data, updateData, className }: CountryPickerProps) {
  const [changedWithAmounts, setChangedWithAmounts] = useState(false);
  const country = COUNTRIES.find((c) => c.currency === data.currency) ?? COUNTRIES[0];
  const localMethod = (Object.keys(ZAKAT_PRESETS) as Madhab[]).find((id) => ZAKAT_PRESETS[id].meta.country === country.code);

  const handleChange = (code: string) => {
    const next = COUNTRIES.find((c) => c.code === code);
    if (!next || next.currency === data.currency) return;
    setChangedWithAmounts(hasAmounts(data));
    updateData({ currency: next.currency });
    trackEvent("Settings", AnalyticsEvents.SETTINGS.CURRENCY_CHANGED, next.currency);
  };

  return (
    <div className={className}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <Label htmlFor="country" className="text-base font-semibold text-foreground">Country</Label>
          <p className="text-sm text-muted-foreground">Sets the currency and the account names</p>
        </div>
        <Select value={country.code} onValueChange={handleChange}>
          <SelectTrigger id="country" className="w-full sm:w-64 h-12"><SelectValue /></SelectTrigger>
          <SelectContent>
            {COUNTRIES.map((c) => <SelectItem key={c.code} value={c.code}>{c.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      {changedWithAmounts && (
        <p role="status" className="mt-3 p-4 rounded-lg bg-tertiary/10 border border-tertiary/30 text-sm text-foreground">
          The amounts you already entered are not converted. They now count as {currencySymbol(data.currency)}, so please check them.
        </p>
      )}
      {isUK(data) && localMethod && data.madhab !== localMethod && (
        <div className="mt-3 flex flex-col sm:flex-row sm:items-center gap-3 p-4 bg-accent rounded-lg">
          <p className="flex-1 text-sm text-foreground">
            The UK method has rules for UK pensions. Other methods leave them out. It is based on NZF's published guidance. NZF has not reviewed or endorsed it.
          </p>
          <Button className="min-h-12 shrink-0" onClick={() => updateData({ madhab: localMethod })}>Use the UK method</Button>
        </div>
      )}
    </div>
  );
}
