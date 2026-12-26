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
import { FundAmounts, FundType, ZakatFormData, ZakatMethodologyConfig, formatCurrency } from "@zakatflow/core";
import { Info, Plus, Trash } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { StepContent } from "@/content/steps";
import { CurrencyInput } from "./CurrencyInput";

const FUNDS: { type: FundType; label: string }[] = [
  { type: "equity", label: "Shares (equity)" },
  { type: "shariah", label: "Shariah fund" },
  { type: "mixed", label: "Mix of shares and bonds" },
  { type: "property", label: "Property" },
  { type: "fixed_income", label: "Bonds or cash" },
];

/** Replaces the US account names on the retirement step. */
export function getUKPensionContent(content: StepContent, methodHasRule: boolean): StepContent {
  const intro = {
    summary: methodHasRule
      ? "UK, based on NZF's published guidance: a pension counts at any age, on the share of the fund held in Zakatable assets. That share depends on the type of fund."
      : "In ZakatFlow, this method covers US retirement accounts. It has no rule for UK pensions.",
    deepLink: "/methodology#retirement",
  };
  return {
    ...content,
    title: "What pensions do you have?",
    subtitle: "Workplace pensions, personal pensions and SIPPs.",
    introByMethodology: Object.fromEntries(Object.keys(content.introByMethodology ?? {}).map((key) => [key, intro])) as StepContent["introByMethodology"],
    tips: [],
    learnMore: undefined,
  };
}

interface UKPensionsProps {
  data: ZakatFormData;
  updateData: (updates: Partial<ZakatFormData>) => void;
  config: ZakatMethodologyConfig;
}

export function UKPensions({ data, updateData, config }: UKPensionsProps) {
  const funds = data.pensionFunds ?? {};
  const [rows, setRows] = useState<FundType[]>(() => {
    const used = FUNDS.map((f) => f.type).filter((t) => (funds[t] ?? 0) > 0);
    return used.length ? used : ["equity"];
  });
  const rates = config.assets.retirement.fund_rates;
  const change = (next: FundAmounts) => updateData({ pensionFunds: next });
  const free = FUNDS.filter((f) => !rows.includes(f.type));

  return (
    <div className="space-y-6">
      {!rates && (
        <div className="flex items-start gap-3 p-4 rounded-lg bg-amber-500/10 border border-amber-500/20">
          <Info className="w-5 h-5 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
          <p className="text-sm text-foreground">
            Your pensions will be left out, and your result will be shown as a subtotal.
          </p>
        </div>
      )}
      <div>
        <h3 className="font-medium text-foreground">Workplace and personal pensions</h3>
        <p className="text-sm text-muted-foreground">
          Include SIPPs. Your pension statement or app shows the fund type. Not sure? Choose Shares.
        </p>
      </div>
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
            <CurrencyInput label="Pension value" value={value} onChange={(v) => change({ ...funds, [type]: v })} testId={`pension-${type}`} />
            {value > 0 && rate !== undefined && (
              <div className="p-3 bg-accent rounded-lg text-sm">
                <span className="text-muted-foreground">Zakatable amount: </span>
                <span className="font-medium text-primary">{formatCurrency(value * rate, data.currency)} ({Math.round(rate * 100)}% of the value)</span>
              </div>
            )}
          </div>
        );
      })}
      {free.length > 0 && (
        <Button variant="outline" className="min-h-12 gap-2" onClick={() => setRows([...rows, free[0].type])}>
          <Plus className="w-4 h-4" /> Add another type of fund
        </Button>
      )}
      <div className="p-4 bg-muted/50 rounded-lg space-y-1">
        <p className="text-sm font-medium text-foreground">Leave these out</p>
        <p className="text-sm text-muted-foreground">
          Final salary (defined benefit) pensions and the State Pension count only once they are paid to you.
        </p>
      </div>
    </div>
  );
}
