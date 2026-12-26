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
import { COUNTRIES, type Madhab, ZakatFormData, getCountry } from "@zakatflow/core";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { trackEvent, AnalyticsEvents } from "@/lib/analytics";
import { hasAmounts } from "@/lib/region";
import { isMethod } from "@/lib/methods";

interface CountryPickerProps {
  data: ZakatFormData;
  updateData: (updates: Partial<ZakatFormData>) => void;
  className?: string;
}

/** Sets the currency and account names. The methodology stays the person's own choice. */
export function CountryPicker({ data, updateData, className }: CountryPickerProps) {
  const [changedWithAmounts, setChangedWithAmounts] = useState(false);
  const country = getCountry(data);
  const { suggested_method: suggested } = country;

  const handleChange = (code: string) => {
    const next = COUNTRIES.find(({ meta }) => meta.code === code);
    if (!next || next === country) return;
    const currency = next.currency.code;
    const [oldTaxRate, taxRate] = [country, next].map(({ retirement }) => retirement.law?.default_tax_rate);
    setChangedWithAmounts(currency !== data.currency && hasAmounts(data));
    updateData({
      country: code,
      currency,
      // A rate the person chose stays
      ...(taxRate !== undefined && (oldTaxRate === undefined || data.estimatedTaxRate === oldTaxRate) && { estimatedTaxRate: taxRate }),
    });
    if (currency !== data.currency) trackEvent("Settings", AnalyticsEvents.SETTINGS.CURRENCY_CHANGED, currency);
  };

  return (
    <div className={className}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <Label htmlFor="country" className="text-base font-semibold text-foreground">Country</Label>
          <p className="text-sm text-muted-foreground">Sets the currency and the account names</p>
        </div>
        <Select value={country.meta.code} onValueChange={handleChange}>
          <SelectTrigger id="country" className="w-full sm:w-64 h-12"><SelectValue /></SelectTrigger>
          <SelectContent>
            {COUNTRIES.map(({ meta, currency }) => <SelectItem key={meta.code} value={meta.code}>{meta.name} ({currency.symbol})</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      {changedWithAmounts && (
        <p role="status" className="mt-3 text-tertiary font-semibold">
          The amounts you already entered are not converted. They now count as {country.currency.symbol}, so please check them.
        </p>
      )}
      {suggested && isMethod(suggested.id) && data.madhab !== suggested.id && (
        <div className="mt-3 flex flex-col sm:flex-row sm:items-center gap-3 p-4 bg-accent rounded-lg">
          <p className="flex-1 text-sm text-foreground">
            {suggested.why}
          </p>
          <Button className="min-h-12 shrink-0" onClick={() => updateData({ madhab: suggested.id as Madhab })}>Use the {suggested.name}</Button>
        </div>
      )}
    </div>
  );
}
