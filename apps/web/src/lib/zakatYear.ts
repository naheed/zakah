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
import { addYears, formatHijri, fromHijri, parseDay, toDay, toHijri } from "@zakatflow/core";
import type { CalendarType, ZakatYear } from "@/types/donations";

/** The same day in another year of the chosen calendar. A Hijri year is about 11 days shorter. */
export function addZakatYears(day: string, years: number, calendar: CalendarType): string {
  if (calendar === "gregorian") return addYears(day, years);
  const hijri = toHijri(parseDay(day));
  return toDay(fromHijri(hijri.day, hijri.month, hijri.year + years));
}

export function formatDay(day: string, calendar: CalendarType): string {
  const date = parseDay(day).toLocaleDateString("en-US", { dateStyle: "long" });
  return calendar === "hijri" ? `${date} (${formatHijri(day)})` : date;
}

/** Zakat is due when the year ends. */
export function getDueText(year: Pick<ZakatYear, "hawl_end">, calendar: CalendarType): string {
  const today = toDay();
  if (year.hawl_end === today) return "Due today";
  return `${year.hawl_end < today ? "Due since" : "Due on"} ${formatDay(year.hawl_end, calendar)}`;
}
