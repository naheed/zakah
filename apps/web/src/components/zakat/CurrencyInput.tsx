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

import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { formatCurrency, parseMathExpression } from "@zakatflow/core";
import { useCurrency } from "@/hooks/useCurrency";
import { currencySymbol } from "@/lib/region";
import { cn } from "@/lib/utils";
import { Explanation, Why } from "./Why";

interface DocumentContribution {
  documentId: string;
  documentName: string;
  institutionName: string;
  amount: number;
}

interface CurrencyInputProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  /** What to enter, below the box */
  help?: ReactNode;
  /** The ruling behind it, opened in place */
  why?: { title: string; explanation: string };
  /** What the method makes of the amount, or a warning about it */
  note?: ReactNode;
  documentContributions?: DocumentContribution[];
  testId?: string;
}

const withoutCommas = (text: string) => text.replace(/,/g, "");
const withCommas = (amount: number) => (amount > 0 ? amount.toLocaleString("en-US", { maximumFractionDigits: 10 }) : "");
const isSum = (text: string) => /^[0-9+\-*/().\s,]*$/.test(text);

/** A box for an amount. It also takes sums, such as 1000 + 500. */
export function CurrencyInput({ label, value, onChange, help, why, note, documentContributions = [], testId }: CurrencyInputProps) {
  const id = useId();
  const currency = useCurrency();
  const [text, setText] = useState(withCommas(value));
  const [isFocused, setIsFocused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastValue = useRef(value);

  // Show an amount that changed elsewhere, such as from a statement
  useEffect(() => {
    if (value !== lastValue.current && !isFocused) {
      setText(withCommas(value));
      setError(null);
      lastValue.current = value;
    }
  }, [value, isFocused]);

  // The box can't show an amount below zero, so it must not pass one on either
  const acceptAmount = (sum: string) => {
    const parsed = parseMathExpression(withoutCommas(sum));
    const amount = Math.max(0, parsed);
    setError(parsed < 0 ? "An amount can't be below zero" : null);
    onChange(amount);
    lastValue.current = amount;
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const typed = event.target.value;
    setText(typed);
    if (isSum(typed)) {
      acceptAmount(typed);
    } else {
      setError("Use only numbers and + − × ÷ signs");
      onChange(0);
    }
  };

  const handleBlur = () => {
    setIsFocused(false);
    if (!text) return;
    const amount = Math.max(0, parseMathExpression(withoutCommas(text)));
    setText(withCommas(amount));
    lastValue.current = amount;
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData("text");
    if (!pasted.includes(",")) return;
    event.preventDefault();
    const { selectionStart, selectionEnd } = event.currentTarget;
    const next = text.slice(0, selectionStart ?? 0) + withoutCommas(pasted).trim() + text.slice(selectionEnd ?? 0);
    setText(next);
    if (isSum(next)) acceptAmount(next);
  };

  const documentTotal = documentContributions.reduce((sum, { amount }) => sum + amount, 0);
  const helpId = `${id}-help`;
  const errorId = `${id}-error`;

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block font-semibold text-foreground">{label}</label>
      <div
        className={cn(
          "flex h-[52px] items-center gap-2 rounded-lg border bg-card px-4 focus-within:ring-2",
          error ? "border-destructive focus-within:ring-destructive" : "border-input focus-within:border-ring focus-within:ring-ring",
        )}
      >
        <span aria-hidden className="text-lg text-muted-foreground">{currencySymbol(currency)}</span>
        <input
          id={id}
          type="text"
          value={text}
          onChange={handleChange}
          onFocus={() => setIsFocused(true)}
          onBlur={handleBlur}
          onPaste={handlePaste}
          aria-invalid={!!error}
          aria-describedby={cn(error && errorId, help && helpId) || undefined}
          autoComplete="off"
          className="h-full min-w-0 flex-1 bg-transparent text-lg tabular-nums text-foreground focus:outline-none"
          data-testid={testId}
        />
      </div>
      {error && <p id={errorId} role="alert" className="font-semibold text-destructive">{error}</p>}
      {why ? (
        <Why text={help && <span id={helpId}>{help}</span>} about={label} className="text-muted-foreground"><Explanation {...why} /></Why>
      ) : help && (
        <p id={helpId} className="text-muted-foreground">{help}</p>
      )}
      {note && <div className="text-foreground">{note}</div>}
      {documentContributions.length > 0 && (
        <p className="text-muted-foreground">
          {formatCurrency(documentTotal, currency)} is from {[...new Set(documentContributions.map(doc => doc.institutionName || doc.documentName || "a statement"))].join(", ")}.
        </p>
      )}
    </div>
  );
}
