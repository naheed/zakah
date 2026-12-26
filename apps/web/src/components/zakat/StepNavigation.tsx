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
import { Button } from "@/components/ui/button";

/** The bar at the bottom of each page: the total so far, and the way on. */
export function StepNavigation({ onNext, children }: { onNext: () => void; children?: ReactNode }) {
  return (
    <section aria-label="Continue" className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex h-20 max-w-4xl items-center justify-between gap-4 px-6">
        <div>{children}</div>
        <Button size="lg" onClick={onNext}>Continue</Button>
      </div>
    </section>
  );
}
