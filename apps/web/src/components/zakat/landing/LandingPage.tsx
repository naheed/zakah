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

import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { formatCompactCurrency, formatCurrency, ZAKAT_PRESETS, DEFAULT_CONFIG, DEFAULT_METHOD } from "@zakatflow/core";
import { ArrowRight } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { content as c } from "@/content";
import { landing } from "@/content/marketing";
import { SiteHeaderAction } from "@/components/layout/SiteHeader";
import { useIsMobile } from "@/hooks/use-mobile";
import { useUsageMetrics } from "@/hooks/useUsageMetrics";
import { AHMED_ASSETS, calculateAhmed } from "@/lib/caseStudyData";
import { METHOD_KINDS } from "@/lib/methods";
import { Footer } from "../Footer";
import { ZakatSankeyChart } from "../ZakatSankeyChart";

const linkClass = "inline-block py-1 text-primary underline underline-offset-4 hover:no-underline";
const headingClass = "text-xl md:text-xl font-semibold text-foreground";

const example = calculateAhmed(DEFAULT_CONFIG);
const exampleAssets = AHMED_ASSETS[AHMED_ASSETS.length - 1].amount;

function Items({ items }: { items: readonly { title: string; description: string }[] }) {
    return (
        <ul className="mt-6 grid gap-6 md:grid-cols-3 md:gap-8">
            {items.map(({ title, description }) => (
                <li key={title}>
                    <h3 className="font-semibold text-foreground">{title}</h3>
                    <p className="mt-1 text-muted-foreground">{description}</p>
                </li>
            ))}
        </ul>
    );
}

export function LandingPage({ onNext }: { onNext: () => void }) {
    const startRef = useRef<HTMLButtonElement>(null);
    const [isStartVisible, setIsStartVisible] = useState(true);
    const isMobile = useIsMobile();
    const { data: metrics } = useUsageMetrics();

    useEffect(() => {
        const observer = new IntersectionObserver(([entry]) => setIsStartVisible(entry.isIntersecting));
        observer.observe(startRef.current!);
        return () => observer.disconnect();
    }, []);

    return (
        <div className="min-h-[calc(100dvh-4rem)] bg-background">
            {/* Only while the main button is out of view, so there is one at a time */}
            {!isStartVisible && (
                <SiteHeaderAction>
                    <Button onClick={onNext} size="sm">{c.common.buttons.startCalculating}</Button>
                </SiteHeaderAction>
            )}

            <div className="mx-auto max-w-4xl space-y-20 px-4 py-12 md:space-y-28 md:py-20">
                <section>
                    <h1 className="text-xl md:text-2xl font-semibold text-foreground">{landing.headline}</h1>
                    <p className="mt-4 max-w-2xl text-lg md:text-lg text-muted-foreground">{landing.subhead}</p>
                    <div className="mt-8 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-6">
                        <Button ref={startRef} size="lg" onClick={onNext} data-testid="start-calculating-button" className="gap-2 text-lg h-14 px-8 w-full sm:w-auto">
                            {c.common.buttons.startCalculating}
                            <ArrowRight className="w-5 h-5" weight="bold" />
                        </Button>
                        <a href="/samples/sample-zakat-report.pdf" target="_blank" rel="noopener noreferrer" className={linkClass}>
                            {landing.sampleReport}
                        </a>
                    </div>
                    <p className="mt-4 text-muted-foreground">
                        {landing.reassurance}
                        {metrics && ` People have calculated ${formatCompactCurrency(metrics.allTime.totalZakat, "USD")} in Zakat here.`}
                    </p>
                </section>

                <section>
                    <h2 className={headingClass}>{landing.example.heading}</h2>
                    <p className="mt-2 text-muted-foreground">
                        {landing.example.intro(formatCurrency(exampleAssets, "USD", 0), formatCurrency(example.zakatDue, "USD", 0))}
                    </p>
                    <div className="mt-6">
                        <ZakatSankeyChart
                            data={{ ...example.assetBreakdown, ...example }}
                            enhancedData={{ ...example, calculationMode: DEFAULT_METHOD }}
                            currency="USD"
                            width={isMobile ? 360 : undefined}
                            height={isMobile ? 340 : 420}
                        />
                    </div>
                    <Link to="/methodology#case-study" className={`mt-4 ${linkClass}`}>{landing.example.link}</Link>
                </section>

                <section>
                    <h2 className={headingClass}>{landing.waysToStart.heading}</h2>
                    <Items items={landing.waysToStart.items} />
                </section>

                <div className="grid gap-16 md:grid-cols-2 md:gap-8">
                    <section>
                        <h2 className={headingClass}>{landing.methods.heading}</h2>
                        {METHOD_KINDS.map(({ title, methods }) => (
                            <div key={title} className="mt-6">
                                <h3 className="font-semibold text-foreground">{title}</h3>
                                <ul className="mt-2 space-y-2 text-muted-foreground">
                                    {methods.map(method => <li key={method}>{ZAKAT_PRESETS[method].meta.name}</li>)}
                                </ul>
                            </div>
                        ))}
                        <Link to="/methodology" className={`mt-4 ${linkClass}`}>{landing.methods.link}</Link>
                    </section>
                    <section>
                        <h2 className={headingClass}>{landing.assets.heading}</h2>
                        <ul className="mt-6 space-y-2 text-muted-foreground">
                            {landing.assets.names.map(name => <li key={name}>{name}</li>)}
                        </ul>
                    </section>
                </div>

                <section>
                    <h2 className={headingClass}>{landing.privacy.heading}</h2>
                    <Items items={landing.privacy.items} />
                    <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
                        <Link to="/privacy" className={linkClass}>{landing.privacy.link}</Link>
                        <a href="https://github.com/naheed/zakah" target="_blank" rel="noopener noreferrer" className={linkClass}>
                            {landing.privacy.sourceLink}
                        </a>
                    </div>
                </section>
            </div>

            <Footer />
        </div>
    );
}
