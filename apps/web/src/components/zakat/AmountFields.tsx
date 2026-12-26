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

import { type ReactNode, useState } from "react";
import { type UploadedDocument, type ZakatFormData, formatCurrency } from "@zakatflow/core";
import { getDocumentContributionsForField } from "@/hooks/useDocumentExtraction";
import { getCountedAmount, isFieldUsed } from "@/lib/countedAmounts";
import { type AmountField, getAmount, setAmount } from "@/lib/formAmounts";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "./CurrencyInput";

export interface AmountFieldSpec {
  field: AmountField;
  label: string;
  help?: ReactNode;
  why?: { title: string; explanation: string };
  /** An amount we ask for although Zakat isn't due on it, such as interest */
  isReminder?: boolean;
  /** Says how much counts. Left out, it shows the amount and the share when that is less than all. */
  describeCounted?: (counted: string, value: number) => string;
  /** A warning about the amount typed */
  getWarning?: (value: number) => string | undefined;
  /** Replaces the box for an amount, such as with one for a weight */
  render?: (value: number, onChange: (value: number) => void) => ReactNode;
  testId?: string;
}

interface AmountFieldsProps {
  fields: AmountFieldSpec[];
  data: ZakatFormData;
  updateData: (updates: Partial<ZakatFormData>) => void;
  uploadedDocuments: UploadedDocument[];
}

/** The boxes on a page. Amounts that the chosen method ignores are listed in one line instead of asked for. */
export function AmountFields({ fields, data, updateData, uploadedDocuments }: AmountFieldsProps) {
  const [showIgnored, setShowIgnored] = useState(false);
  const isAsked = ({ field, isReminder }: AmountFieldSpec) => isReminder || isFieldUsed(data, field);
  const ignored = fields.filter(spec => !isAsked(spec));
  const typed = ignored.reduce((sum, { field }) => sum + getAmount(data, field), 0);

  const renderField = (spec: AmountFieldSpec) => {
    const { field, label, help, why, isReminder, describeCounted, getWarning, render, testId } = spec;
    const value = getAmount(data, field);
    const onChange = (amount: number) => updateData(setAmount(data, field, amount));
    if (render) return <div key={field}>{render(value, onChange)}</div>;

    const counted = value > 0 && !isReminder && isAsked(spec) ? getCountedAmount(data, field) : value;
    const warning = getWarning?.(value);
    return (
      <CurrencyInput
        key={field}
        label={label}
        help={help}
        why={why}
        value={value}
        onChange={onChange}
        note={warning
          ? <span role="status" className="font-semibold text-tertiary">{warning}</span>
          : counted !== value && (describeCounted ?? defaultDescription)(formatCurrency(counted, data.currency), value, counted)}
        documentContributions={getDocumentContributionsForField(uploadedDocuments, field)}
        testId={testId}
      />
    );
  };

  return (
    <div className="space-y-6">
      {fields.filter(isAsked).map(renderField)}
      {ignored.length > 0 && (
        <div className="space-y-6">
          <p className="text-muted-foreground">
            Your method doesn't count: {ignored.map(({ label }) => label).join(", ")}.
            {typed > 0 && ` The ${formatCurrency(typed, data.currency)} you entered is kept but not counted.`}{" "}
            <Button variant="link" className="h-auto p-0 font-normal underline" aria-expanded={showIgnored} onClick={() => setShowIgnored(!showIgnored)}>
              {showIgnored ? "Hide" : "Enter anyway"}
            </Button>
            {!showIgnored && ", to compare methods later."}
          </p>
          {showIgnored && ignored.map(renderField)}
        </div>
      )}
    </div>
  );
}

const defaultDescription = (text: string, value: number, counted: number) => `${text} counts (${Math.round((counted / value) * 100)}%)`;
