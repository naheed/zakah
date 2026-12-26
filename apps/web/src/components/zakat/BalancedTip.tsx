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
import { CaretDown, Lightbulb, Info } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { motion, AnimatePresence } from "framer-motion";

interface BalancedTipProps {
    /** Short summary that's always visible */
    summary: string;
    /** Detailed content shown when expanded */
    details?: string;
    /** Source citation */
    source?: string;
    /** Visual variant */
    variant?: "tip" | "info" | "warning";
    /** Whether the tip starts expanded */
    defaultOpen?: boolean;
}

/**
 * A balanced tip component that shows a summary immediately visible
 * with expandable details for users who want more information.
 * 
 * Addresses the UX feedback that tips should be visible without interaction.
 */
export function BalancedTip({
    summary,
    details,
    source,
    variant = "tip",
    defaultOpen = false,
}: BalancedTipProps) {
    const [isOpen, setIsOpen] = useState(defaultOpen);

    const Icon = variant === "info" ? Info : Lightbulb;
    const hasExpandable = !!details || !!source;

    const colorClasses = {
        tip: {
            bg: "bg-tertiary/10",
            border: "border-tertiary/30",
            icon: "text-tertiary",
            accent: "border-l-tertiary/30",
        },
        info: {
            bg: "bg-muted",
            border: "border-border",
            icon: "text-muted-foreground",
            accent: "border-l-border",
        },
        warning: {
            bg: "bg-tertiary/10",
            border: "border-tertiary/30",
            icon: "text-tertiary",
            accent: "border-l-tertiary/30",
        },
    };

    const colors = colorClasses[variant];

    if (!hasExpandable) {
        // Simple display without expandable content
        return (
            <div
                className={cn(
                    "flex items-start gap-3 p-3 rounded-lg border-l-4",
                    colors.bg,
                    colors.border,
                    colors.accent
                )}
            >
                <Icon className={cn("w-4 h-4 mt-0.5 shrink-0", colors.icon)} weight="duotone" />
                <p className="text-sm text-foreground/90 leading-relaxed">{summary}</p>
            </div>
        );
    }

    return (
        <Collapsible open={isOpen} onOpenChange={setIsOpen}>
            <div
                className={cn(
                    "rounded-lg border-l-4 overflow-hidden",
                    colors.bg,
                    colors.border,
                    colors.accent
                )}
            >
                {/* Always visible summary */}
                <CollapsibleTrigger asChild>
                    <button
                        className={cn(
                            "w-full flex items-start gap-3 p-3 text-left transition-colors",
                            "hover:bg-black/5 dark:hover:bg-white/5"
                        )}
                    >
                        <Icon className={cn("w-4 h-4 mt-0.5 shrink-0", colors.icon)} weight="duotone" />
                        <span className="flex-1 text-sm text-foreground/90 leading-relaxed">
                            {summary}
                        </span>
                        <CaretDown
                            className={cn(
                                "w-4 h-4 mt-0.5 shrink-0 text-muted-foreground transition-transform",
                                isOpen && "rotate-180"
                            )}
                            weight="bold"
                        />
                    </button>
                </CollapsibleTrigger>

                {/* Expandable details */}
                <CollapsibleContent>
                    <AnimatePresence>
                        <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            className="px-3 pb-3 pt-0"
                        >
                            <div className="pl-7 border-t border-current/10 pt-2 space-y-2">
                                {details && (
                                    <p className="text-sm text-muted-foreground leading-relaxed">
                                        {details}
                                    </p>
                                )}
                                {source && (
                                    <p className="text-sm text-muted-foreground/70 italic">
                                        Source: {source}
                                    </p>
                                )}
                            </div>
                        </motion.div>
                    </AnimatePresence>
                </CollapsibleContent>
            </div>
        </Collapsible>
    );
}

/**
 * A stack of balanced tips for a step
 */
interface BalancedTipsProps {
    tips: Array<{
        summary: string;
        details?: string;
        source?: string;
        variant?: "tip" | "info" | "warning";
    }>;
}

export function BalancedTips({ tips }: BalancedTipsProps) {
    if (!tips || tips.length === 0) return null;

    return (
        <div className="space-y-2">
            {tips.map((tip, index) => (
                <BalancedTip key={index} {...tip} />
            ))}
        </div>
    );
}
