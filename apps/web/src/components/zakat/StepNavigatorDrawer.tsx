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
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer";
import type { Step } from "@/lib/wizardSteps";
import { cn } from "@/lib/utils";

interface StepNavigatorDrawerProps {
  steps: Step[];
  currentStep: Step;
  onStepSelect: (step: Step) => void;
  children: ReactNode;
}

/** The list of pages, to go straight to one */
export function StepNavigatorDrawer({ steps, currentStep, onStepSelect, children }: StepNavigatorDrawerProps) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Drawer open={isOpen} onOpenChange={setIsOpen}>
      <DrawerTrigger asChild>{children}</DrawerTrigger>
      <DrawerContent className="max-h-[85vh]" aria-describedby={undefined}>
        <DrawerHeader className="text-left"><DrawerTitle>Go to a page</DrawerTitle></DrawerHeader>
        <ul className="overflow-y-auto px-4 pb-8">
          {steps.map(step => {
            const isCurrent = step.id === currentStep.id;
            return (
              <li key={step.id} className="border-b border-border">
                <button
                  type="button"
                  aria-current={isCurrent ? "step" : undefined}
                  onClick={() => { onStepSelect(step); setIsOpen(false); }}
                  className={cn("min-h-14 w-full text-left hover:underline", isCurrent && "font-semibold")}
                >
                  {step.title}
                </button>
              </li>
            );
          })}
        </ul>
      </DrawerContent>
    </Drawer>
  );
}
