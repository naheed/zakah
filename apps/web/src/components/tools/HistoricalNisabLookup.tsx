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
import { type NisabStandard, calculateNisab, formatCurrency } from "@zakatflow/core";
import { Calendar as CalendarIcon } from "@phosphor-icons/react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useNisab } from "@/hooks/useNisab";

/** The nisab on a day in the past, for people who pay for earlier years */
export function HistoricalNisabLookup() {
  const [date, setDate] = useState<Date>(new Date());
  const [isOpen, setIsOpen] = useState(false);
  const { data: prices, isLoading } = useNisab(date);
  const row = (label: string, standard: NisabStandard, ounce: number) => (
    <div className="flex items-baseline justify-between gap-4 border-b border-border py-3">
      <dt>
        {label}
        <span className="block text-sm">{formatCurrency(ounce, "USD", 2)} an ounce</span>
      </dt>
      <dd className="tabular-nums text-foreground">{formatCurrency(calculateNisab(prices!.silver_price, prices!.gold_price, standard))}</dd>
    </div>
  );

  return (
    <div className="space-y-2">
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" aria-label={`Date: ${format(date, "PPP")}`} className="gap-2 font-normal">
            <CalendarIcon aria-hidden className="h-4 w-4" />
            {format(date, "PPP")}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            selected={date}
            onSelect={(next) => { if (next) setDate(next); setIsOpen(false); }}
            initialFocus
            disabled={(day) => day > new Date() || day < new Date("1900-01-01")}
          />
        </PopoverContent>
      </Popover>
      {isLoading ? <p>Loading the prices of that day…</p>
        : prices ? <dl>{row("By silver, 595 grams", "silver", prices.silver_price)}{row("By gold, 85 grams", "gold", prices.gold_price)}</dl>
          : <p>We have no prices for this day.</p>}
    </div>
  );
}
