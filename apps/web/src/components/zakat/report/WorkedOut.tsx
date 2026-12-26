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

import type { ZakatCalculationResult, ZakatFormData } from "@zakatflow/core";
import { getDebtRows, getReportRows } from "@/lib/reportRows";

interface WorkedOutProps {
  data: ZakatFormData;
  result: ZakatCalculationResult;
  format: (amount: number) => string;
}

/** One list from what the person entered to the wealth that counts, with a reason in each row. */
export function WorkedOut({ data, result, format }: WorkedOutProps) {
  return (
    <section>
      <h2 className="text-lg font-semibold text-foreground">How it was worked out</h2>
      <dl className="mt-2" data-testid="worked-out">
        {getReportRows(data, result, format).map((row, i) => (
          <Row key={i} label={row.label} reason={row.reason} amount={format(row.counted)} />
        ))}
        {getDebtRows(data, format).map(row => (
          <Row key={row.label} label={row.label} reason={row.reason} amount={row.deduction > 0 ? `−${format(row.deduction)}` : format(0)} />
        ))}
        <div className="flex justify-between gap-4 border-t border-foreground py-4 font-semibold text-foreground">
          <dt>Zakatable wealth</dt>
          <dd className="tabular-nums">{format(result.netZakatableWealth)}</dd>
        </div>
      </dl>
    </section>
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
