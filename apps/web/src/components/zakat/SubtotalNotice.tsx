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


import { AssetItem, type ZakatFormData, formatCurrency } from "@zakatflow/core";
import { Info } from "@phosphor-icons/react";
import { describeUnassessed } from "@/lib/region";

/** Shown when the methodology has no rule for some amounts, so the result leaves them out. */
export function SubtotalNotice({ items = [], data }: { items?: AssetItem[]; data: Pick<ZakatFormData, "country" | "currency"> }) {
  if (items.length === 0) return null;
  const { total, names, suggested } = describeUnassessed(items, data);
  return (
    <div role="status" className="flex items-start gap-3 p-4 mb-8 rounded-lg bg-tertiary/10 border border-tertiary/30">
      <Info className="w-5 h-5 shrink-0 mt-0.5 text-tertiary" />
      <div className="space-y-1">
        <p className="font-semibold text-foreground">This is a subtotal. It leaves out your {names}.</p>
        <p className="text-sm text-muted-foreground">
          Your chosen method has no rule for {formatCurrency(total, data.currency)} in your {names}. Ask a scholar you trust{suggested && `, or switch to the ${suggested.name}`}.
        </p>
      </div>
    </div>
  );
}
