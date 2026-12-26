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
import { type Country, FundAmounts, FundType, ZakatFormData, ZakatMethodologyConfig, formatCurrency, getAccounts } from "@zakatflow/core";
import { Trash } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CurrencyInput } from "./CurrencyInput";

const FUNDS: { type: FundType; label: string }[] = [
  { type: "equity", label: "Shares (equity)" },
  { type: "shariah", label: "Shariah fund" },
  { type: "mixed", label: "Mix of shares and bonds" },
  { type: "property", label: "Property" },
  { type: "fixed_income", label: "Bonds or cash" },
];

/** Pensions that are counted by the type of fund they hold, with a box for each type */
interface FundPensionsProps {
  data: ZakatFormData;
  updateData: (updates: Partial<ZakatFormData>) => void;
  config: ZakatMethodologyConfig;
  country: Country;
}

export function FundPensions({ data, updateData, config, country }: FundPensionsProps) {
  const funds = data.pensionFunds ?? {};
  const used = FUNDS.map((f) => f.type).filter((t) => (funds[t] ?? 0) > 0);
  const [chosen, setRows] = useState<FundType[]>(used.length ? used : ["equity"]);
  // Also a type that was filled in elsewhere while the page is open
  const rows = [...chosen, ...used.filter((t) => !chosen.includes(t))];
  const rates = config.assets.retirement.fund_rates;
  const change = (next: FundAmounts) => updateData({ pensionFunds: next });
  const free = FUNDS.filter((f) => !rows.includes(f.type));

  return (
    <div className="space-y-6">
      {!rates && <p role="status">Your pensions will be left out, and your result will be shown as a subtotal.</p>}
      <p className="text-muted-foreground">
        {country.retirement.note}
      </p>
      {rows.map((type) => {
        const value = funds[type] ?? 0;
        const rate = rates?.[type];
        return (
          <div key={type} className="space-y-3">
            <div className="flex gap-2">
              <Select value={type} onValueChange={(v) => {
                const { [type]: moved, ...rest } = funds;
                setRows(rows.map((r) => (r === type ? (v as FundType) : r)));
                change({ ...rest, [v]: moved ?? 0 });
              }}>
                <SelectTrigger className="flex-1 min-h-12" aria-label="Type of pension fund"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {FUNDS.filter((f) => f.type === type || !rows.includes(f.type)).map((f) => (
                    <SelectItem key={f.type} value={f.type}>{f.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {rows.length > 1 && (
                <Button variant="ghost" size="icon" className="min-h-12 min-w-12" aria-label="Remove this fund type" onClick={() => {
                  const { [type]: _gone, ...rest } = funds;
                  setRows(rows.filter((r) => r !== type));
                  change(rest);
                }}><Trash className="w-5 h-5" /></Button>
              )}
            </div>
            <CurrencyInput
              label={getAccounts(country, "fund_pension")[0].label}
              value={value}
              onChange={(v) => change({ ...funds, [type]: v })}
              note={value > 0 && rate !== undefined && `${formatCurrency(value * rate, data.currency)} counts (${Math.round(rate * 100)}% of the value)`}
              testId={`pension-${type}`}
            />
          </div>
        );
      })}
      {free.length > 0 && (
        <Button variant="outline" className="min-h-12 gap-2" onClick={() => setRows([...rows, free[0].type])}>
          Add another type of fund
        </Button>
      )}
    </div>
  );
}
