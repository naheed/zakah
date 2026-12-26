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

import { formatCurrency, getMethodologyDisplayName, Madhab, type ZakatCalculationResult } from "@zakatflow/core";
import { getPastYearsNote } from "@/lib/reportRows";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";

interface ReportHeroProps {
    zakatDue: number;
    /** Everything the person entered, before the method leaves anything out. */
    assetsEntered: number;
    assetsNotCounted: number;
    totalLiabilities: number;
    netZakatableWealth: number;
    currency: string;
    isAboveNisab: boolean;
    madhab: string;
    zakatRate?: number;
    pastYears?: ZakatCalculationResult['pastYears'];
}

/** The answer, then the one sum that leads to it. */
export function ReportHero({
    zakatDue,
    assetsEntered,
    assetsNotCounted,
    totalLiabilities,
    netZakatableWealth,
    currency,
    isAboveNisab,
    madhab,
    zakatRate = 0.025,
    pastYears,
}: ReportHeroProps) {
    // Ids such as uk_nzf are not readable, so those use the display name
    const madhabName = madhab.includes("_") ? getMethodologyDisplayName(madhab as Madhab) : madhab.charAt(0).toUpperCase() + madhab.slice(1);
    const rateLabel = `${Number((zakatRate * 100).toFixed(3))}%`;
    const money = (amount: number) => formatCurrency(amount, currency, 0);

    const pastYearsNote = getPastYearsNote({ pastYears }, money);

    const sum = [
        { label: "Assets entered", value: money(assetsEntered) },
        ...(assetsNotCounted > 0 ? [{ label: "Not counted by your method", value: `−${money(assetsNotCounted)}` }] : []),
        ...(totalLiabilities > 0 ? [{ label: "Debts deducted", value: `−${money(totalLiabilities)}` }] : []),
    ];

    return (
        <section className="grid gap-8 md:grid-cols-2 md:gap-12">
            <div>
                <h2 className="text-base font-semibold text-foreground">Zakat due</h2>
                <div className="mt-1 text-2xl font-semibold text-foreground break-words" data-testid="zakat-due-amount">
                    <AnimatedNumber value={zakatDue} format={money} />
                </div>
                <p className="mt-3 text-sm text-muted-foreground">
                    {isAboveNisab
                        ? `${rateLabel} of your zakatable wealth.${pastYearsNote ? ` ${pastYearsNote}` : ""}`
                        : "Your zakatable wealth is below the nisab, the minimum for Zakat to be due."}
                </p>
                <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    <span>{madhabName} Methodology</span>
                    <span>{isAboveNisab ? "Nisab Met" : "Below Nisab"}</span>
                </p>
            </div>

            <dl className="space-y-2 text-sm self-center" data-testid="report-sum">
                {sum.map(({ label, value }) => (
                    <div key={label} className="flex justify-between gap-4">
                        <dt className="text-muted-foreground">{label}</dt>
                        <dd className="tabular-nums text-foreground">{value}</dd>
                    </div>
                ))}
                <div className="flex justify-between gap-4 border-t border-border pt-2 font-semibold text-foreground">
                    <dt>Zakatable wealth</dt>
                    <dd className="tabular-nums">{money(netZakatableWealth)}</dd>
                </div>
            </dl>
        </section>
    );
}
