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

import type { ReactNode } from "react";
import { type Madhab, ZAKAT_PRESETS, defaultFormData } from "@zakatflow/core";
import { getRuleText } from "@/content/methodGuidance";
import { EDUCATION_SAVINGS_LABEL, type RuleId, getMethodRule } from "@/content/methodComparison";
import { getPageRule } from "@/content/pageRules";
import { TOPICS, getTopicText } from "@/lib/topics";
import { getMethodName, getMethodSummary, MethodSelect } from "./MethodPicker";
import { MethodReason } from "./MethodReason";
import { Why } from "./Why";

interface Subject {
  /** Its name in getRuleText and getPageRule */
  id: string;
  label: string;
  /** Its rules. Without them, the sentence of the calculator says enough. */
  getText?: (method: Madhab) => string;
}

const getCalculatorRule = (id: string, madhab: Madhab) => getPageRule(id, { ...defaultFormData, madhab });
const getRules = (...rules: RuleId[]) => (method: Madhab) => rules.map((rule) => getMethodRule(rule, method)).join(" ");

const TEXTS: Record<string, Subject["getText"]> = {
  investments: (method) => `${getCalculatorRule("investments", method)} ${getMethodRule("reits", method)}`,
  retirement: getRules("retirement"),
  "real-estate": (method) => `${getCalculatorRule("real-estate", method)} ${getMethodRule("land", method, "Land you keep for its price to rise")} ${getMethodRule("undecided", method, "Property you haven't decided about")}`,
};

const TOPIC_SUBJECTS: Subject[] = TOPICS.map((topic) => ({ id: topic.id, label: getTopicText(topic, defaultFormData).label, getText: TEXTS[topic.id] }));
const afterRetirement = TOPIC_SUBJECTS.findIndex(({ id }) => id === "retirement") + 1;

/** Everything a method has a rule for: the threshold, what people own, and what they owe */
const SUBJECTS: Subject[] = [
  { id: "nisab", label: "Nisab and the year", getText: getRules("nisab", "year", "solar-rate") },
  ...TOPIC_SUBJECTS.slice(0, afterRetirement),
  ...(EDUCATION_SAVINGS_LABEL ? [{ id: "education-savings", label: EDUCATION_SAVINGS_LABEL, getText: getRules("education-savings") }] : []),
  ...TOPIC_SUBJECTS.slice(afterRetirement),
  { id: "liabilities", label: "What you owe", getText: getRules("debts") },
];

/** The text, with each web address in it as a link that shows only the site's name */
function withLinks(text: string): ReactNode[] {
  return text.split(/(https?:\/\/[^\s;,)]+)/).map((part, i) => i % 2 === 0 ? part : (
    <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-4 hover:no-underline">
      {new URL(part).hostname.replace(/^www\./, "")}
    </a>
  ));
}

function Rule({ method, subject: { id, label, getText } }: { method: Madhab; subject: Subject }) {
  const text = getText?.(method) ?? getCalculatorRule(id, method);
  const { description, scholarly_basis, guidance } = getRuleText(ZAKAT_PRESETS[method], id);
  if (!description && !guidance) return <p>{text}</p>;
  const evidence = [description, scholarly_basis].filter((part) => part !== undefined);
  return (
    <>
      <Why text={text} about={`${label}, ${getMethodName(method)}`}>
        {guidance && <MethodReason guidance={guidance} />}
        {guidance && evidence.length > 0 ? (
          <details>
            <summary className="min-h-11 cursor-pointer py-2 text-primary">Full evidence</summary>
            <div className="space-y-2 text-sm">{evidence.map((part) => <p key={part}>{withLinks(part)}</p>)}</div>
          </details>
        ) : evidence.map((part) => <p key={part}>{withLinks(part)}</p>)}
      </Why>
      {guidance?.basis === "our_reading" && <p className="text-sm">Our reading, not a published ruling</p>}
      {guidance?.basis === "published" && guidance.our_reading && <p className="text-sm">Partly our reading</p>}
    </>
  );
}

/** The section of an address, such as /methodology#stocks, for each subject */
const ANCHORS: Record<string, string> = {
  "liquid-assets": "liquid", investments: "stocks", "precious-metals": "metals", "real-estate": "realestate", "debt-owed-to-you": "debts",
};

/** What a method does with each thing people own or owe. All of it comes from its config. */
export function MethodRules({ method, onChange }: { method: Madhab; onChange: (method: Madhab) => void }) {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <MethodSelect value={method} onChange={onChange} />
        <p className="text-sm text-muted-foreground">{getMethodSummary(method)}</p>
      </div>
      <dl>
        {SUBJECTS.map((subject) => (
          <div key={subject.id} id={ANCHORS[subject.id] ?? subject.id} className="scroll-mt-24 border-b border-border py-4">
            <dt className="font-semibold text-foreground">{subject.label}</dt>
            <dd className="mt-1"><Rule method={method} subject={subject} /></dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
