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

import { type Madhab, ZAKAT_PRESETS, type ZakatMethodologyConfig, defaultFormData } from "@zakatflow/core";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getPageRule } from "@/content/pageRules";
import { TOPICS } from "@/lib/topics";
import { getMethodName, MethodSelect } from "./MethodPicker";
import { Why } from "./Why";

const NONE = "none";
const METHODS = Object.keys(ZAKAT_PRESETS) as Madhab[];

/** The explanation and the source that a method's config gives for a page of the calculator */
export function getRuleSource({ assets, liabilities }: ZakatMethodologyConfig, stepId: string): { description?: string; scholarly_basis?: string } {
  switch (stepId) {
    case "liquid-assets": return assets.cash;
    case "investments": return assets.investments.passive_investments;
    case "retirement": return assets.retirement;
    case "precious-metals": return assets.precious_metals.jewelry;
    case "crypto": return assets.crypto;
    case "real-estate": return assets.real_estate;
    case "business": return assets.business;
    case "debt-owed-to-you": return assets.debts_owed_to_user;
    case "trusts": return assets.trusts ?? {};
    case "illiquid-assets": return assets.illiquid_assets ?? {};
    case "liabilities": return liabilities.personal_debt;
    default: return {};
  }
}

const SUBJECTS = [...TOPICS.map(({ id, text }) => ({ id: id as string, label: text.label })), { id: "liabilities", label: "What you owe" }];

function Rule({ method, stepId, label }: { method: Madhab; stepId: string; label: string }) {
  const text = getPageRule(stepId, { ...defaultFormData, madhab: method });
  const { description, scholarly_basis } = getRuleSource(ZAKAT_PRESETS[method], stepId);
  if (!description) return <p>{text}</p>;
  return (
    <Why text={text} about={`${label}, ${getMethodName(method)}`}>
      <p>{description}</p>
      {scholarly_basis && <p><span className="font-semibold">Source:</span> {scholarly_basis}</p>}
    </Why>
  );
}

interface MethodRulesProps {
  method: Madhab;
  other?: Madhab;
  onChange: (method: Madhab, other?: Madhab) => void;
}

/** What a method does with each thing people own or owe, next to a second method if wanted. All of it comes from the methods' configs. */
export function MethodRules({ method, other, onChange }: MethodRulesProps) {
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
      <dl>
        {SUBJECTS.map(({ id, label }) => (
          <div key={id} className="border-b border-border py-4">
            <dt className="font-semibold text-foreground">{label}</dt>
            {[method, ...(other ? [other] : [])].map((name) => (
              <dd key={name} className="mt-1">
                {other && <p className="mt-2 text-sm text-muted-foreground">{getMethodName(name)}</p>}
                <Rule method={name} stepId={id} label={label} />
              </dd>
            ))}
          </div>
        ))}
      </dl>
    </div>
  );
}
