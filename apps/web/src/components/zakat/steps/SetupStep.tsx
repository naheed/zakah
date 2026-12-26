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

import { useId } from "react";
import { useZakatPersistence } from "@/hooks/useZakatPersistence";
import { content as c } from "@/content";
import { cn } from "@/lib/utils";
import { Madhab, MADHAB_RULES } from "@zakatflow/core";
import { Check, Sparkle, ListChecks, ShieldCheck, BookOpen, type Icon } from "@phosphor-icons/react";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { MadhhabRules } from "@zakatflow/core";
import { CountryPicker } from "../CountryPicker";
import { StepHeader } from "../StepHeader";
import { Link } from "react-router-dom";

interface ChoiceCardsProps<T extends string> {
    title: string;
    value: T;
    onChange: (value: T) => void;
    choices: { value: T; icon: Icon; title: string; description: string }[];
}

/** A question with one answer, shown as cards. The arrow keys move between the answers. */
function ChoiceCards<T extends string>({ title, value, onChange, choices }: ChoiceCardsProps<T>) {
    const id = useId();
    return (
        <div className="space-y-4">
            <h2 id={id} className="text-base font-semibold text-foreground">{title}</h2>
            <RadioGroup
                aria-labelledby={id}
                value={value}
                onValueChange={(next) => onChange(next as T)}
                className="grid grid-cols-1 md:grid-cols-2 gap-4"
            >
                {choices.map(({ value: choice, icon: ChoiceIcon, title: name, description }) => {
                    const isSelected = choice === value;
                    return (
                        <div key={choice} className="relative">
                            <RadioGroupItem
                                value={choice}
                                id={`${id}-${choice}`}
                                aria-labelledby={`${id}-${choice}-name`}
                                aria-describedby={`${id}-${choice}-description`}
                                className="peer sr-only"
                            />
                            <Label
                                htmlFor={`${id}-${choice}`}
                                className={cn(
                                    "flex h-full flex-col p-4 rounded-lg border-2 transition-all cursor-pointer hover:border-primary/50 font-normal leading-normal",
                                    "peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2",
                                    isSelected ? "border-primary bg-primary/5" : "border-border bg-card"
                                )}
                            >
                                <span className="flex items-start justify-between mb-2">
                                    <ChoiceIcon
                                        className={cn("w-6 h-6", isSelected ? "text-primary" : "text-muted-foreground")}
                                        weight={isSelected ? "fill" : "duotone"}
                                    />
                                    {isSelected && (
                                        <span className="w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                                            <Check className="w-3 h-3 text-primary-foreground" weight="bold" />
                                        </span>
                                    )}
                                </span>
                                <span id={`${id}-${choice}-name`} className={cn("text-base font-semibold mb-1", isSelected ? "text-primary" : "text-foreground")}>{name}</span>
                                <span id={`${id}-${choice}-description`} className="text-sm text-muted-foreground">{description}</span>
                            </Label>
                        </div>
                    );
                })}
            </RadioGroup>
        </div>
    );
}

export function SetupStep() {
    const { formData, updateFormData } = useZakatPersistence();
    const { isSimpleMode, madhab } = formData;

    const handleModeChange = (mode: 'simple' | 'detailed') => {
        updateFormData({ isSimpleMode: mode === 'simple' });
    };

    const handleMadhabChange = (newMadhab: Madhab) => {
        updateFormData({ madhab: newMadhab });
    };

    return (
        <div className="space-y-8">
            <StepHeader
                title={c.wizard.preferences.title}
                emoji={<Sparkle className="w-8 h-8 text-primary" weight="duotone" />}
            />

            <div className="space-y-8">
                <ChoiceCards
                    title={c.wizard.preferences.entryMethod.title}
                    value={formData.entryMethod ?? 'manual'}
                    onChange={(entryMethod) => updateFormData({ entryMethod })}
                    choices={[
                        { value: 'manual', icon: ListChecks, ...c.wizard.preferences.entryMethod.manual },
                        { value: 'upload', icon: Sparkle, ...c.wizard.preferences.entryMethod.upload },
                    ]}
                />

                <ChoiceCards
                    title={c.wizard.preferences.calculationMode.title}
                    value={isSimpleMode ? 'simple' : 'detailed'}
                    onChange={handleModeChange}
                    choices={[
                        { value: 'detailed', icon: ListChecks, ...c.wizard.preferences.calculationMode.detailed },
                        { value: 'simple', icon: Sparkle, ...c.wizard.preferences.calculationMode.simple },
                    ]}
                />

                <CountryPicker data={formData} updateData={updateFormData} className="pt-4 border-t border-border" />

                {/* Section 2: Methodology */}
                <div className="space-y-4 pt-4 border-t border-border">
                    <div className="flex items-center gap-2">
                        <Label className="text-base font-semibold text-foreground">
                            {c.wizard.preferences.methodology.title}
                        </Label>
                        <ShieldCheck className="w-4 h-4 text-muted-foreground" />
                    </div>
                    <p className="text-sm text-muted-foreground -mt-2 mb-2">
                        {c.wizard.preferences.methodology.description}
                    </p>

                    {/* Methodology Link - Before choices */}
                    <Link
                        to="/methodology"
                        className="flex items-center gap-3 mb-4 p-3 bg-muted/50 rounded-lg hover:bg-muted transition-colors group"
                    >
                        <BookOpen className="w-5 h-5 text-primary group-hover:scale-110 transition-transform" weight="duotone" />
                        <div className="flex-1">
                            <p className="font-semibold text-foreground text-sm">Learn about our methodology</p>
                            <p className="text-sm text-muted-foreground">Supports Sheikh Joe Bradford (Default), AMJA & classical opinions</p>
                        </div>
                    </Link>

                    <RadioGroup
                        aria-label={c.wizard.preferences.methodology.title}
                        value={madhab}
                        onValueChange={(v) => handleMadhabChange(v as Madhab)}
                        className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                    >
                        {(Object.values(MADHAB_RULES) as MadhhabRules[]).map((rule) => {
                            const isSelected = madhab === rule.name;
                            return (
                                <div key={rule.name} className="relative">
                                    <RadioGroupItem
                                        value={rule.name}
                                        id={rule.name}
                                        className="peer sr-only"
                                    />
                                    <Label
                                        htmlFor={rule.name}
                                        className={cn(
                                            "flex items-center p-3 rounded-lg border-2 cursor-pointer transition-all hover:bg-muted/50",
                                            "peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2",
                                            isSelected
                                                ? "border-primary bg-primary/5"
                                                : "border-border bg-card"
                                        )}
                                    >
                                        <div className="flex-1">
                                            <div className={cn("font-semibold", isSelected && "text-primary")}>
                                                {rule.displayName}
                                            </div>
                                            {rule.name === 'school_1' && (
                                                <span className="text-sm text-muted-foreground">Standard</span>
                                            )}
                                        </div>
                                        {isSelected && (
                                            <Check className="w-4 h-4 text-primary" weight="bold" />
                                        )}
                                    </Label>
                                </div>
                            );
                        })}
                    </RadioGroup>
                </div>
            </div>
        </div>
    );
}
