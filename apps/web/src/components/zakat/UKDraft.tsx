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
import { FundAmounts, FundType, ZakatFormData, ZakatMethodologyConfig, formatCurrency } from "@zakatflow/core";
import { Info, Plus, Trash } from "@phosphor-icons/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { StepContent } from "@/content/steps";
import { CurrencyInput } from "./CurrencyInput";

const ukPensionIntro = (summary: string) => ({ summary, deepLink: "/methodology#retirement" });
/** Replaces the US account names on the retirement step. */
export const ukPensionContent = (content: StepContent, hasRule: boolean): StepContent => ({
  ...content,
  title: "What pensions do you have?",
  subtitle: "Workplace pensions, personal pensions and SIPPs.",
  introByMethodology: Object.fromEntries(Object.keys(content.introByMethodology ?? {}).map((k) => [k, ukPensionIntro(hasRule
    ? "UK, based on NZF's published guidance: a pension counts at any age, on the share of the fund held in Zakatable assets. That share depends on the type of fund."
    : "This method was written for US retirement accounts. It has no rule for UK pensions.")])) as StepContent["introByMethodology"],
  tips: [],
  learnMore: undefined,
});

export const isUK = (data: Pick<ZakatFormData, "currency">) => data.currency === "GBP";

const FUNDS: { type: FundType; label: string }[] = [
  { type: "equity", label: "Shares (equity)" },
  { type: "shariah", label: "Shariah fund" },
  { type: "mixed", label: "Mix of shares and bonds" },
  { type: "property", label: "Property" },
  { type: "fixed_income", label: "Bonds or cash" },
];

export function RegionPicker({ data, updateData }: { data: ZakatFormData; updateData: (u: Partial<ZakatFormData>) => void }) {
  const uk = isUK(data);
  return (
    <div className="space-y-3 pt-4 border-t border-border">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <Label className="text-base font-semibold text-foreground">Country</Label>
          <p className="text-sm text-muted-foreground">Sets the currency and the account names</p>
        </div>
        <Select value={uk ? "GB" : "US"} onValueChange={(v) => updateData({ currency: v === "GB" ? "GBP" : "USD" })}>
          <SelectTrigger className="w-full sm:w-64 min-h-12" aria-label="Country"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="US">United States ($)</SelectItem>
            <SelectItem value="GB">United Kingdom (£)</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {uk && data.madhab !== "uk_nzf" && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 bg-accent rounded-lg">
          <p className="flex-1 text-sm text-foreground">
            The UK method has rules for UK pensions. Other methods leave them out. It is based on NZF's published guidance. NZF has not reviewed or endorsed it.
          </p>
          <Button className="min-h-12 shrink-0" onClick={() => updateData({ madhab: "uk_nzf" })}>Use the UK method</Button>
        </div>
      )}
    </div>
  );
}

export function UKPensions({ data, updateData, config }: { data: ZakatFormData; updateData: (u: Partial<ZakatFormData>) => void; config: ZakatMethodologyConfig }) {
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
            Your chosen method has no rule for UK pensions. We'll leave them out and show your result as a subtotal.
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

export function SubtotalNotice({ items, currency }: { items: { name: string; value: number }[]; currency: string }) {
  return (
    <div role="status" className="flex items-start gap-3 p-4 mb-8 rounded-xl bg-amber-500/10 border border-amber-500/30">
      <Info className="w-5 h-5 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
      <div className="space-y-1">
        <p className="font-medium text-foreground">This is a subtotal. Your UK pensions are not included.</p>
        <p className="text-sm text-muted-foreground">
          Your chosen method has no rule for {formatCurrency(items.reduce((s, i) => s + i.value, 0), currency)} of UK pensions. Ask a scholar you trust, or switch to the UK method.
        </p>
      </div>
    </div>
  );
}
