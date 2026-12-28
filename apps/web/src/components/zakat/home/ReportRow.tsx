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
import type { SavedCalculation } from "@/hooks/useSavedCalculations";
import { describeReportBasis } from "@/lib/reportBasis";
import { ListRow } from "@/components/ui/list-row";

interface ReportRowProps {
  report: SavedCalculation;
  onOpen: (report: SavedCalculation) => void;
  /** Also the method and the metal prices it was calculated with */
  showBasis?: boolean;
  className?: string;
}

/** One saved report, on the home page and on Reports */
export function ReportRow({ report, onOpen, showBasis, className }: ReportRowProps) {
  return (
    <ListRow
      title={report.name}
      detail={(
        <>
          {`Saved ${new Date(report.updated_at).toLocaleDateString("en-US", { dateStyle: "long" })}`}
          {showBasis && <span className="block">{describeReportBasis(report.form_data, report.prices)}</span>}
        </>
      )}
      value={report.is_above_nisab ? formatCurrency(report.zakat_due, report.form_data.currency) : "No Zakat due"}
      className={className}
      onClick={() => onOpen(report)}
    />
  );
}
