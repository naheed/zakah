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
import { formatCurrency } from "@zakatflow/core";
import { Progress } from "@/components/ui/progress";

interface LeftToGiveProps {
  due: number;
  given: number;
  currency: string;
}

/** The one number that matters after the calculation. */
export function LeftToGive({ due, given, currency }: LeftToGiveProps) {
  const format = (amount: number) => formatCurrency(amount, currency);
  const extra = given - due;
  return (
    <div>
      <h2 className="text-lg font-semibold text-foreground">Left to give</h2>
      <p className="break-words text-2xl font-semibold tabular-nums text-foreground">{format(Math.max(0, -extra))}</p>
      <Progress value={Math.min(100, (given / due) * 100)} aria-label="Zakat given" className="my-4 h-2" />
      <p className="text-muted-foreground">
        {extra >= 0
          ? `You gave all of your ${format(due)} Zakat${extra > 0 ? `, and ${format(extra)} more` : ""}.`
          : `You gave ${format(given)} of ${format(due)}.`}
      </p>
    </div>
  );
}
