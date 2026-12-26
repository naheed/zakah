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

import type { ReactNode } from "react";
import type { ZakatCalculationResult, ZakatFormData } from "@zakatflow/core";
import { getDebtRows, getReportRows, getWealthReason } from "@/lib/reportRows";

interface WorkedOutProps {
  data: ZakatFormData;
  result: ZakatCalculationResult;
  format: (amount: number) => string;
}

/** What counts, what is taken off, and the wealth that is left, with a reason in each row. */
export function WorkedOut({ data, result, format }: WorkedOutProps) {
  const debts = getDebtRows(data, format);
  const wealthReason = getWealthReason(result, format);
  return (
    <section>
      <h2 className="text-lg font-semibold text-foreground">How it was worked out</h2>
      <div className="mt-4 space-y-6" data-testid="worked-out">
        <Group title="What counts">
          {getReportRows(data, result, format).map((row, i) => (
            <Row key={i} label={row.label} reason={row.reason} amount={format(row.counted)} />
          ))}
          {debts.length > 0 && <Total label="Total that counts" amount={format(result.totalAssets)} />}
        </Group>
        {debts.length > 0 && (
          <Group title="What is taken off">
            {debts.map(row => <Row key={row.label} label={row.label} reason={row.reason} amount={format(row.deduction)} />)}
            <Total label="Total taken off" amount={format(result.totalLiabilities)} />
          </Group>
        )}
        <dl className="border-t border-foreground">
          <Total label="Zakatable wealth" reason={wealthReason} amount={format(result.netZakatableWealth)} />
        </dl>
      </div>
    </section>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="font-semibold text-foreground">{title}</h3>
      <dl>{children}</dl>
    </div>
  );
}

function Row({ label, reason, amount }: { label: string; reason: string; amount: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border py-3 last-of-type:border-b-0">
      <dt>
        <span className="block text-foreground">{label}</span>
        <span className="block text-sm text-muted-foreground">{reason}</span>
      </dt>
      <dd className="shrink-0 tabular-nums text-foreground">{amount}</dd>
    </div>
  );
}

function Total({ label, reason, amount }: { label: string; reason?: string | null; amount: string }) {
  return (
    <div className="flex items-center justify-between gap-4 pt-3 font-semibold text-foreground">
      <dt>
        <span className="block">{label}</span>
        {reason && <span className="block text-sm font-normal text-muted-foreground">{reason}</span>}
      </dt>
      <dd className="shrink-0 tabular-nums">{amount}</dd>
    </div>
  );
}
