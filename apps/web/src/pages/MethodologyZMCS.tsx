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
import { useLocation, useSearchParams } from "react-router-dom";
import { saveAs } from "file-saver";
import { ZAKAT_PRESETS, DEFAULT_METHOD } from "@zakatflow/core";
import { METHODS, METHOD_KINDS, isMethod } from "@/lib/methods";
import { ArticleLayout } from "@/components/layout/ArticleLayout";
import { Bullets, Code, Facts, Part, Section, TextLink } from "@/components/layout/ArticleParts";
import { Button } from "@/components/ui/button";
import { JsonViewer } from "@/components/ui/JsonViewer";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MethodSelect } from "@/components/zakat/MethodPicker";
import { ZMCS_TEMPLATE } from "@/content/config-template";
import { ZMCS_DOCS, type ZMCSField } from "@/content/zmcs-docs";
import { AnalyticsEvents, trackEvent } from "@/lib/analytics";

const SECTIONS = [
    { id: "what-is-zmcs", title: "What is ZMCS?" },
    { id: "how-it-works", title: "How it works" },
    { id: "registry", title: "The methods" },
    { id: "config-reference", title: "Every field" },
    { id: "presets", title: "The config of a method" },
];

const [whatIsZmcs, howItWorks, registry, reference, presets] = SECTIONS;

const PRESETS = METHODS.map((method) => ZAKAT_PRESETS[method]);
const VERSION = PRESETS.map(({ meta }) => meta.zmcs_version).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).pop();

function FieldRow({ field }: { field: ZMCSField }) {
    const facts = [field.type, field.required ? "required" : "optional", field.default && `default ${field.default}`].filter(Boolean).join(", ");
    return (
        <div id={field.path} className="scroll-mt-24 space-y-2 border-b border-border py-4">
            <a href={`#${field.path}`} className="break-all font-mono text-sm font-semibold text-primary underline-offset-4 hover:underline">{field.path}</a>
            <p className="text-sm">{facts}</p>
            <p>{field.description}</p>
            {field.options && (
                <ul className="space-y-1">
                    {field.options.map(({ value, label }) => <li key={value}><Code>{value}</Code> {label}</li>)}
                </ul>
            )}
            {field.detail && (
                <details>
                    <summary className="cursor-pointer text-primary">Scholarly detail</summary>
                    <p className="mt-2">{field.detail}</p>
                </details>
            )}
            {field.helpText && <p className="text-sm">Help text in the calculator: <Code>{field.helpText}</Code></p>}
        </div>
    );
}

function Fields({ fields }: { fields: ZMCSField[] }) {
    const groups = [...new Set(fields.map(({ group }) => group))];
    return (
        <div className="space-y-8">
            {groups.map((group) => (
                <div key={group ?? ""}>
                    {group && <h4 className="font-semibold text-foreground">{group}</h4>}
                    {fields.filter((field) => field.group === group).map((field) => <FieldRow key={field.path} field={field} />)}
                </div>
            ))}
        </div>
    );
}

export function MethodologyZMCS() {
    const { hash } = useLocation();
    const [params, setParams] = useSearchParams();
    const [copied, setCopied] = useState(false);

    const preset = params.get("preset");
    const method = isMethod(preset) ? preset : DEFAULT_METHOD;
    const config = ZAKAT_PRESETS[method];

    // A link to a field opens the tab that it is on
    const path = decodeURIComponent(hash.slice(1));
    const home = ZMCS_DOCS.find(({ fields }) => fields.some((field) => field.path === path));
    const section = (home ?? ZMCS_DOCS.find(({ id }) => id === params.get("section")))?.id ?? "assets";

    /** This drops the link to a field from the address, so the tab is kept there instead */
    const setParam = (name: string, value: string) => setParams((current) => {
        if (home) current.set("section", home.id);
        current.set(name, value);
        return current;
    }, { replace: true, preventScrollReset: true });

    const copyLink = async () => {
        await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}?preset=${method}#presets`);
        trackEvent("Share", AnalyticsEvents.SHARE.METHODOLOGY_LINK);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const download = () =>
        saveAs(new Blob([JSON.stringify(ZMCS_TEMPLATE, null, 2)], { type: "application/json;charset=utf-8" }), "zmcs.template.json");

    return (
        <ArticleLayout
            wide
            title="ZMCS Specification"
            description="The Zakat Methodology Configuration Standard is the open format that holds the rules of every method in ZakatFlow."
            urlPath="/methodology/zmcs"
            summary={
                <>
                    <p>The Zakat Methodology Configuration Standard (ZMCS) is the open format that holds the rules of every method in ZakatFlow. This page describes version {VERSION}.</p>
                    <p>To add a method, follow the <TextLink href="/methodology/zmcs/contributing">contributor guide</TextLink>.</p>
                    <Button variant="outline" onClick={download}>Download a template (JSON)</Button>
                </>
            }
            sections={SECTIONS}
        >
            <Section {...whatIsZmcs}>
                <p>A Zakat calculation depends on what counts, at what rate, and which debts are deducted. Many calculators hide these rules in their code.</p>
                <p>ZMCS keeps them as data: a strictly typed JSON schema with every variable of the calculation. This allows us to:</p>
                <Bullets items={[
                    "Support many methods.",
                    "Add a scholarly opinion without changing the calculation.",
                    "Let scholars and communities write, share and check their own configs.",
                ]} />
            </Section>

            <Section {...howItWorks}>
                <Bullets ordered items={[
                    "You choose a method, or a scholar submits a new config.",
                    "The config is checked against the schema. An invalid config never reaches the calculator.",
                    "For each kind of asset, the calculator reads the rule from the config. Does jewelry count? At what rate? How much of a long-term investment counts? How are retirement accounts treated?",
                    "The result follows that method's rulings. Only the numbers change, not how the result is built.",
                ]} />
                <p>A new method is a new config file. It needs no new code, because every decision in the calculation has a field in the schema.</p>
            </Section>

            <Section {...registry} intro="Each config names its sources, and says where a rule is our reading. No scholar or institution has checked its own config yet.">
                {METHOD_KINDS.map(({ title, description, methods }) => (
                    <Part key={title} title={title}>
                        <p>{description}</p>
                        <Facts items={methods.map((id) => ZAKAT_PRESETS[id]).map(({ meta }) => ({
                            label: meta.name,
                            text: `${meta.author}, version ${meta.version}${meta.tier === "official" ? "" : ", from the community"}`,
                        }))} />
                    </Part>
                ))}
                <p>
                    If you are a scholar or represent an Islamic body, please help us check them. To add a method or send a correction, see the <TextLink href="/methodology/zmcs/contributing">contributor guide</TextLink> and <TextLink href="https://www.github.com/naheed/zakah">GitHub</TextLink>.
                </p>
            </Section>

            <Section {...reference}>
                <p>To compare what the methods do in plain words, use the <TextLink href="/methodology">Methodology page</TextLink>.</p>
                <Tabs value={section} onValueChange={(id) => setParam("section", id)}>
                    <TabsList className="h-auto flex-wrap justify-start">
                        {ZMCS_DOCS.map(({ id, title }) => <TabsTrigger key={id} value={id} className="min-h-11">{title}</TabsTrigger>)}
                    </TabsList>
                    {ZMCS_DOCS.map(({ id, title, description, fields }) => (
                        <TabsContent key={id} value={id} className="mt-6">
                            <Part title={title}><p>{description}</p></Part>
                            <div className="mt-4"><Fields fields={fields} /></div>
                        </TabsContent>
                    ))}
                </Tabs>
            </Section>

            <Section {...presets} intro="These are the configs that the calculator uses.">
                <div className="flex flex-wrap items-center gap-4">
                    <div className="min-w-0 flex-1 basis-64"><MethodSelect value={method} onChange={(id) => setParam("preset", id)} /></div>
                    <Button variant="outline" onClick={copyLink} className="h-12">{copied ? "Copied" : "Copy link"}</Button>
                </div>
                <p>{config.meta.description}</p>
                <JsonViewer data={config} title={`${config.meta.name} (${config.meta.id})`} />
            </Section>
        </ArticleLayout>
    );
}
