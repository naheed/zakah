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
import { Link } from "react-router-dom";
import { ZAKAT_PRESETS, type ZakatFormData, DEFAULT_CONFIG, getCountry } from "@zakatflow/core";
import { type StepContent, getLearnMore } from "@/content/steps";
import { getMethodGuidance } from "@/content/methodGuidance";
import { getPageRule } from "@/content/pageRules";
import { MethodSelect } from "./MethodPicker";
import { MethodReason } from "./MethodReason";
import { RichText } from "./RichText";
import { Why } from "./Why";

interface QuestionLayoutProps {
  title: string;
  /** Which page this is, for the rule of the chosen method */
  stepId: string;
  content: StepContent;
  data: ZakatFormData;
  updateData: (updates: Partial<ZakatFormData>) => void;
  children: ReactNode;
}

/** A page of the calculator: a title, what the chosen method does, and the boxes. "Why?" opens the full rulings in place. */
export function QuestionLayout({ title, stepId, content, data, updateData, children }: QuestionLayoutProps) {
  const method = ZAKAT_PRESETS[data.madhab] ?? DEFAULT_CONFIG;
  const guidance = getMethodGuidance(stepId, data);
  const learnMore = getLearnMore(content, method, getCountry(data));
  const [path, section] = (content.deepLink ?? "/methodology").split("#");

  return (
    <div className="max-w-xl">
      <h1 className="text-xl font-semibold text-foreground">{title}</h1>
      <Why text={getPageRule(stepId, data)} about={title} className="mb-8 mt-2 text-muted-foreground">
        <div className="space-y-2">
          <p className="font-semibold">Your method</p>
          <MethodSelect value={data.madhab} onChange={(madhab) => updateData({ madhab })} />
          {guidance && <MethodReason guidance={guidance} />}
        </div>
        {content.tips?.map(tip => (
          <div key={tip.summary} className="space-y-1">
            <p>{tip.summary}</p>
            {tip.details && <p>{tip.details}</p>}
            {tip.source && <p className="text-sm">Source: {tip.source}</p>}
          </div>
        ))}
        {content.learnMore && learnMore && (
          <div className="space-y-3">
            <p className="font-semibold">{content.learnMore.title}</p>
            <RichText content={learnMore} />
          </div>
        )}
        <Link to={`${path}?methodology=${data.madhab}${section ? `#${section}` : ""}`} className="inline-block text-primary underline underline-offset-4 hover:no-underline">
          Compare what each method says
        </Link>
      </Why>
      <div className="space-y-6">{children}</div>
    </div>
  );
}
