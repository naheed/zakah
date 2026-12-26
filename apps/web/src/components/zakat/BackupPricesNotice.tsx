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
import { Warning } from "@phosphor-icons/react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useCurrency } from "@/hooks/useCurrency";
import { useMetalPrices } from "@/hooks/useMetalPrices";

/** Says that amounts rest on approximate prices. Shows nothing when the day's prices loaded. */
export function BackupPricesNotice() {
  const currency = useCurrency();
  const { goldPrice, silverPrice, isBackup } = useMetalPrices();
  if (!isBackup) return null;

  return (
    <Alert>
      <Warning className="h-4 w-4" weight="fill" aria-hidden />
      <AlertDescription>
        We couldn't load today's metal prices, so we used approximate ones: gold {formatCurrency(goldPrice, currency, 2)} and
        silver {formatCurrency(silverPrice, currency, 2)} per ounce. They affect the nisab and any gold or silver entered by
        weight. Reload the page to try again.
      </AlertDescription>
    </Alert>
  );
}
