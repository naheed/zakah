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
import { type RuleId, getSectionReadings, groupMethods } from "@/content/methodComparison";
import { getMethodName } from "./MethodPicker";

const toFacts = (groups: ReturnType<typeof groupMethods>) =>
  groups.map(({ text, methods }) => ({ label: methods.map(getMethodName).join(", "), text }));

/** What the methods say about one question, grouped by their answer. All of it comes from their configs. */
export function MethodGroups({ title, rule }: { title: string; rule: RuleId }) {
  return <Part title={title}><Facts items={toFacts(groupMethods(rule))} /></Part>;
}

/** Which parts of these rules no published source settles. Nothing if every method has a source for all of it. */
export function OurReadings({ section }: { section: string }) {
  const readings = getSectionReadings(section);
  if (readings.length === 0) return null;
  return (
    <details>
      <summary className="min-h-11 cursor-pointer py-2 text-primary">What is our reading here</summary>
      <div className="mt-2 rounded-lg bg-muted p-4"><Facts items={toFacts(readings)} /></div>
    </details>
  );
}
