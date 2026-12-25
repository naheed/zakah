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


import { AssetItem, formatCurrency } from "@zakatflow/core";
import { Info } from "@phosphor-icons/react";

/** Shown when the methodology has no rule for some amounts, so the result leaves them out. */
export function SubtotalNotice({ items = [], currency }: { items?: AssetItem[]; currency: string }) {
  if (items.length === 0) return null;
  const total = items.reduce((sum, item) => sum + item.value, 0);
  return (
    <div role="status" className="flex items-start gap-3 p-4 mb-8 rounded-xl bg-amber-500/10 border border-amber-500/30">
      <Info className="w-5 h-5 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
      <div className="space-y-1">
        <p className="font-medium text-foreground">This is a subtotal. Your UK pensions are not included.</p>
        <p className="text-sm text-muted-foreground">
          Your chosen method has no rule for {formatCurrency(total, currency)} of UK pensions. Ask a scholar you trust, or switch to the UK method.
        </p>
      </div>
    </div>
  );
}
