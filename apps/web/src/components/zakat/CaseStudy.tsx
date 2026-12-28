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
import { Section } from "@/components/layout/ArticleParts";
import { AHMED_ASSETS, AHMED_LIABILITIES, type CaseStudyRow, getAhmedResults } from "@/lib/caseStudyData";

function Amounts({ title, rows }: { title: string; rows: CaseStudyRow[] }) {
  return (
    <table className="w-full text-left">
      <caption className="pb-2 text-left font-semibold text-foreground">{title}</caption>
      <tbody>
        {rows.map(({ label, amount, note }) => (
          <tr key={label} className="border-b border-border">
            <th scope="row" className={`py-3 pr-4 ${label.startsWith("Total") ? "font-semibold text-foreground" : "font-normal"}`}>
              {label}
              {note && <span className="block text-sm">{note}</span>}
            </th>
            <td className="py-3 text-right tabular-nums text-foreground">{formatCurrency(amount)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The same family by every method */
export function CaseStudy() {
  const results = getAhmedResults();
  return (
    <Section
      id="case-study"
      title="Example: The Ahmed Family"
      intro={`Ahmed is 42 and Fatima is 40. With the same amounts, their Zakat goes from ${formatCurrency(results[0].zakatDue)} to ${formatCurrency(results[results.length - 1].zakatDue)}, depending on how a method treats retirement accounts, shares, jewelry and debts.`}
    >
      <Amounts title="Their Zakat by each method" rows={results.map(({ label, zakatDue }) => ({ label, amount: zakatDue }))} />
      <details>
        <summary className="min-h-11 cursor-pointer py-2 text-primary">What they own and owe</summary>
        <div className="mt-4 space-y-6">
          <Amounts title="What they own" rows={AHMED_ASSETS} />
          <Amounts title="What they owe" rows={AHMED_LIABILITIES} />
        </div>
      </details>
    </Section>
  );
}
