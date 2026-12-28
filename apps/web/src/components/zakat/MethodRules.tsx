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
import { type Madhab, ZAKAT_PRESETS, defaultFormData } from "@zakatflow/core";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getRuleText } from "@/content/methodGuidance";
import { EDUCATION_SAVINGS_LABEL, type RuleId, getMethodRule } from "@/content/methodComparison";
import { getPageRule } from "@/content/pageRules";
import { TOPICS, getTopicText } from "@/lib/topics";
import { getMethodName, MethodSelect } from "./MethodPicker";
import { MethodReason } from "./MethodReason";
import { Why } from "./Why";
import { METHODS } from "@/lib/methods";

const NONE = "none";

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
  "real-estate": (method) => `${getCalculatorRule("real-estate", method)} ${getMethodRule("land", method, "Land you keep for its price to rise")}`,
};

const TOPIC_SUBJECTS: Subject[] = TOPICS.map((topic) => ({ id: topic.id, label: getTopicText(topic, defaultFormData).label, getText: TEXTS[topic.id] }));
const afterRetirement = TOPIC_SUBJECTS.findIndex(({ id }) => id === "retirement") + 1;

/** Everything a method has a rule for: the threshold, what people own, and what they owe */
const SUBJECTS: Subject[] = [
  { id: "nisab", label: "Nisab and the year", getText: getRules("nisab", "year") },
  ...TOPIC_SUBJECTS.slice(0, afterRetirement),
  ...(EDUCATION_SAVINGS_LABEL ? [{ id: "education-savings", label: EDUCATION_SAVINGS_LABEL, getText: getRules("education-savings") }] : []),
  ...TOPIC_SUBJECTS.slice(afterRetirement),
  { id: "liabilities", label: "What you owe", getText: getRules("debts") },
];

function Rule({ method, subject: { id, label, getText }, isOpen }: { method: Madhab; subject: Subject; isOpen: boolean }) {
  const text = getText?.(method) ?? getCalculatorRule(id, method);
  const { description, scholarly_basis, guidance } = getRuleText(ZAKAT_PRESETS[method], id);
  if (!description && !guidance) return <p>{text}</p>;
  return (
    <>
      <Why text={text} about={`${label}, ${getMethodName(method)}`} defaultOpen={isOpen}>
        {guidance && <MethodReason guidance={guidance} />}
        {description && <p><span className="font-semibold">In detail:</span> {description}</p>}
        {scholarly_basis && <p><span className="font-semibold">Evidence:</span> {scholarly_basis}</p>}
      </Why>
      {guidance?.basis === "our_reading" && <p className="text-sm">Our reading, not a published ruling</p>}
      {guidance?.basis === "published" && guidance.our_reading && <p className="text-sm">Partly our reading</p>}
    </>
  );
}

interface MethodRulesProps {
  method: Madhab;
  other?: Madhab;
  onChange: (method: Madhab, other?: Madhab) => void;
}

/** What a method does with each thing people own or owe, next to a second method if wanted. All of it comes from the methods' configs. */
export function MethodRules({ method, other, onChange }: MethodRulesProps) {
  const [isAllOpen, setIsAllOpen] = useState(false);
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <p className="font-semibold text-foreground">Method</p>
          <MethodSelect value={method} onChange={(next) => onChange(next, other)} />
        </div>
        <div className="space-y-2">
          <p className="font-semibold text-foreground">Compare with</p>
          <Select value={other ?? NONE} onValueChange={(next) => onChange(method, next === NONE ? undefined : next as Madhab)}>
            <SelectTrigger aria-label="Compare with" className="h-12 bg-card"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>No other method</SelectItem>
              {METHODS.map((name) => <SelectItem key={name} value={name}>{getMethodName(name)}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>
      <Button variant="outline" onClick={() => setIsAllOpen(!isAllOpen)}>
        {isAllOpen ? "Hide reasons and sources" : "Show all reasons and sources"}
      </Button>
      <dl>
        {SUBJECTS.map((subject) => (
          <div key={subject.id} className="border-b border-border py-4">
            <dt className="font-semibold text-foreground">{subject.label}</dt>
            {[method, ...(other ? [other] : [])].map((name) => (
              <dd key={name} className="mt-1">
                {other && <p className="mt-4 text-sm text-muted-foreground">{getMethodName(name)}</p>}
                <Rule key={String(isAllOpen)} method={name} subject={subject} isOpen={isAllOpen} />
              </dd>
            ))}
          </div>
        ))}
      </dl>
    </div>
  );
}
