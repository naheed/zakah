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

import { formatCurrency, parseDay } from "@zakatflow/core";
import { Info } from "@phosphor-icons/react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { ReportPrices } from "@/lib/reportPrices";

interface SavedPricesNoticeProps {
  /** The prices the report uses. */
  prices: ReportPrices;
  /** Today's prices, or null when they could not be loaded. */
  todaysPrices: ReportPrices | null;
  /** The amount the report was saved with, if the report now shows another one. */
  savedZakatDue?: number;
  onUseTodaysPrices: (prices: ReportPrices) => void;
}

/** On a report with its own prices, saved or from a link: which day's prices it uses, and a way to change to today's. Shows nothing when they are the same. */
export function SavedPricesNotice({ prices, todaysPrices, savedZakatDue, onUseTodaysPrices }: SavedPricesNoticeProps) {
  const isToday = todaysPrices?.gold === prices.gold && todaysPrices.silver === prices.silver;
  if (isToday && savedZakatDue === undefined) return null;

  return (
    <Alert>
      <Info className="h-4 w-4" weight="fill" aria-hidden />
      <AlertDescription className="space-y-2">
        <p>
          {prices.asOf
            ? `This report uses gold and silver prices from ${parseDay(prices.asOf).toLocaleDateString("en-US", { dateStyle: "medium" })}.`
            : "This report uses approximate gold and silver prices, because the day's prices could not be loaded."}
          {savedZakatDue !== undefined &&
            ` It was saved with ${formatCurrency(savedZakatDue, prices.currency)} of Zakat due. The amount below is different because the prices or our calculation rules changed since then. We have not changed your saved amount.`}
        </p>
        {todaysPrices && !isToday && (
          <Button variant="outline" size="sm" onClick={() => onUseTodaysPrices(todaysPrices)}>
            Update to today's prices
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}
