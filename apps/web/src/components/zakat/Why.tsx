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

import { type ReactNode, useId, useState } from "react";
import { cn } from "@/lib/utils";

interface WhyProps {
  /** The sentence that the button follows */
  text?: ReactNode;
  /** What the explanation is about, for screen readers */
  about: string;
  /** The explanation, opened in place */
  children: ReactNode;
  className?: string;
  /** Whether it starts open */
  defaultOpen?: boolean;
}

/** A sentence that everyone sees, with "Why?" after it for those who want the ruling. */
export function Why({ text, about, children, className, defaultOpen = false }: WhyProps) {
  const id = useId();
  const [isOpen, setIsOpen] = useState(defaultOpen);
  return (
    <div className={className}>
      <p>
        {text}{text && " "}
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={isOpen ? id : undefined}
          aria-label={`Why? ${about}`}
          onClick={() => setIsOpen(!isOpen)}
          className={cn(
            "relative rounded-sm text-primary underline underline-offset-4 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            "after:absolute after:-inset-x-2 after:-inset-y-3", // Easier to tap than the word alone
          )}
        >
          Why?
        </button>
      </p>
      {isOpen && (
        <div id={id} className="mt-3 space-y-4 rounded-lg bg-muted p-4 text-base text-foreground">{children}</div>
      )}
    </div>
  );
}

/** One explanation from content/fiqhExplanations.ts */
export function Explanation({ title, explanation }: { title: string; explanation: string }) {
  return (
    <div className="space-y-1">
      <p className="font-semibold">{title}</p>
      <p>{explanation}</p>
    </div>
  );
}
