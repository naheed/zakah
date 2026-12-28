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

import { Facts, Part } from "@/components/layout/ArticleParts";
import { type ComparedQuestion, type groupMethods, getReadingGroups, groupWithMost } from "@/content/methodComparison";
import { getMethodName } from "./MethodPicker";

const toFacts = (groups: ReturnType<typeof groupMethods>) =>
  groups.map(({ text, methods }) => ({ label: methods.map(getMethodName).join(", "), text }));

/** What the methods say about one question, grouped by their answer, and which part of it is our reading. All of it comes from their configs. */
export function MethodGroups({ title, rule }: { title: string; rule: ComparedQuestion }) {
  const { exceptions, most } = groupWithMost(rule);
  return (
    <Part title={title}>
      <dl>
        {[...toFacts(exceptions), ...(most ? [{ label: "All other methods", text: most.text }] : [])].map(({ label, text }) => (
          <div key={label} className="border-b border-border py-3 sm:grid sm:grid-cols-[14rem_1fr] sm:gap-x-6">
            <dt className="text-sm text-muted-foreground sm:pt-0.5">{label}</dt>
            <dd className="text-foreground">{text}</dd>
          </div>
        ))}
      </dl>
      <OurReadings rule={rule} />
    </Part>
  );
}

/** Which parts of these rules no published source settles. Nothing if every method has a source for all of it. */
function OurReadings({ rule }: { rule: ComparedQuestion }) {
  const readings = getReadingGroups(rule);
  if (readings.length === 0) return null;
  return (
    <details>
      <summary className="min-h-11 cursor-pointer py-2 text-primary">What is our reading here</summary>
      <div className="mt-2 rounded-lg bg-muted p-4"><Facts items={toFacts(readings)} /></div>
    </details>
  );
}
