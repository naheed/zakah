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

import { useState, useEffect } from "react";
import { saveAs } from "file-saver";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from "@/components/ui/collapsible";

import { Code, FileText, Database, ShieldCheck, Copy, Check, CaretRight, CheckCircle, WarningCircle, Users, GitBranch, ShareNetwork, Lightbulb, LinkSimple, Scales, Eye, EyeSlash } from "@phosphor-icons/react";
import { Link, useSearchParams, useLocation } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { JsonViewer } from "@/components/ui/JsonViewer";
import { ZAKAT_PRESETS } from "@zakatflow/core";
import { ZMCS_TEMPLATE } from "@/content/config-template";
import { ZMCS_DOCS, ZMCSField } from "@/content/zmcs-docs";
import { ArticleLayout } from "@/components/layout/ArticleLayout";
import { Text } from "@/components/ui/typography";
import { cn } from "@/lib/utils";
import { trackEvent, AnalyticsEvents } from "@/lib/analytics";

const tocItems = [
    { id: "what-is-zmcs", number: 1, label: "What is ZMCS?" },
    { id: "how-it-works", number: 2, label: "How It Works" },
    { id: "registry", number: 3, label: "Methodology Registry" },
    { id: "config-reference", number: 4, label: "Configuration Reference" },
    { id: "presets", number: 5, label: "Explorer & JSON" },
];

// ─── Type badge config ───────────────────────────────────────────────────────
const TYPE_STYLES: Record<string, { label: string; className: string }> = {
    string: { label: "STRING", className: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300" },
    "string (url)": { label: "URL", className: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300" },
    boolean: { label: "BOOL", className: "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300" },
    number: { label: "NUM", className: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300" },
    "number (0-1)": { label: "RATE", className: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300" },
    enum: { label: "ENUM", className: "bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300" },
};

// ─── Split a dot path into breadcrumb + leaf with anchor link ────────────────
function FieldPath({ path }: { path: string }) {
    const parts = path.split(".");
    const leaf = parts.pop()!;
    const breadcrumb = parts.join(" › ");

    return (
        <div id={path} className="font-mono text-sm scroll-mt-28 group">
            {breadcrumb && (
                <span className="text-muted-foreground/50 text-xs">
                    {breadcrumb}
                    <span className="mx-0.5">›</span>
                </span>
            )}
            <span className="font-semibold text-primary">{leaf}</span>
            <a href={`#${path}`} className="ml-1.5 opacity-0 group-hover:opacity-60 transition-opacity text-muted-foreground" aria-label={`Link to ${path}`}>
                <LinkSimple className="w-3 h-3 inline" />
            </a>
        </div>
    );
}

// ─── Single field row (stacked layout) ───────────────────────────────────────
function FieldRow({ field }: { field: ZMCSField }) {
    const typeStyle = TYPE_STYLES[field.type] || { label: field.type.toUpperCase(), className: "bg-muted text-muted-foreground" };

    return (
        <div className="py-5 first:pt-0 last:pb-0 space-y-2.5">
            {/* Row 1: Path */}
            <FieldPath path={field.path} />

            {/* Row 2: Type + Required + Default + Category — inline metadata */}
            <div className="flex items-center gap-2 flex-wrap">
                <span className={cn("text-[10px] uppercase tracking-wider font-bold px-1.5 py-0.5 rounded", typeStyle.className)}>
                    {typeStyle.label}
                </span>
                {field.category === 'content' && (
                    <span className="text-[10px] uppercase tracking-wider font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                        UI Content
                    </span>
                )}
                {field.required ? (
                    <span className="text-[10px] uppercase tracking-wider font-bold text-primary">
                        required
                    </span>
                ) : (
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground/40">
                        optional
                    </span>
                )}
                {field.default && (
                    <>
                        <span className="text-muted-foreground/30">·</span>
                        <span className="text-xs text-muted-foreground">
                            Default: <code className="bg-muted px-1 py-0.5 rounded text-[11px]">{field.default}</code>
                        </span>
                    </>
                )}
            </div>

            {/* Row 3: Description — full width for readability */}
            <p className="text-sm leading-relaxed text-foreground/80">
                {field.description}
            </p>

            {/* Row 3b: Expandable scholarly detail */}
            {field.detail && (
                <Collapsible>
                    <CollapsibleTrigger className="text-xs text-primary hover:underline flex items-center gap-1 group/detail">
                        <CaretRight className="w-3 h-3 transition-transform group-data-[state=open]/detail:rotate-90" />
                        Scholarly detail
                    </CollapsibleTrigger>
                    <CollapsibleContent className="mt-2 text-sm text-muted-foreground leading-relaxed pl-4 border-l-2 border-primary/15">
                        {field.detail}
                    </CollapsibleContent>
                </Collapsible>
            )}

            {/* Row 4: Enum options (if any) */}
            {field.options && (
                <div className="mt-1 rounded-lg border border-border/60 overflow-hidden bg-muted/20">
                    {field.options.map((opt, i) => (
                        <div
                            key={opt.value}
                            className={cn(
                                "flex gap-3 px-3 py-2.5 text-sm",
                                i > 0 && "border-t border-border/40"
                            )}
                        >
                            <code className="text-primary font-semibold whitespace-nowrap shrink-0 text-xs pt-0.5">
                                "{opt.value}"
                            </code>
                            <span className="text-muted-foreground text-[13px] leading-relaxed">{opt.label}</span>
                        </div>
                    ))}
                </div>
            )}

            {/* Row 5: Help text cross-reference */}
            {field.helpText && (
                <p className="text-xs text-muted-foreground/60 flex items-center gap-1.5">
                    <Lightbulb className="w-3.5 h-3.5 shrink-0" weight="fill" />
                    <span className="italic">
                        Related guidance: <code className="bg-muted px-1 py-0.5 rounded text-[10px] not-italic">{field.helpText}</code>
                    </span>
                </p>
            )}
        </div>
    );
}

// ─── Group fields by their group property ────────────────────────────────────
function GroupedFields({ fields }: { fields: ZMCSField[] }) {
    const [showContentFields, setShowContentFields] = useState(false);

    // Separate content fields from calculation fields
    const contentFields = fields.filter((f) => f.category === 'content');
    const visibleFields = showContentFields ? fields : fields.filter((f) => f.category !== 'content');

    // Collect fields into ordered groups
    const groups: { name: string; icon?: ZMCSField["groupIcon"]; fields: ZMCSField[] }[] = [];

    visibleFields.forEach((field) => {
        const groupName = field.group || "General";
        const existing = groups.find((g) => g.name === groupName);
        if (existing) {
            existing.fields.push(field);
        } else {
            groups.push({ name: groupName, icon: field.groupIcon, fields: [field] });
        }
    });

    const contentToggle = contentFields.length > 0 ? (
        <div className="mb-4 flex items-center gap-3">
            <button
                onClick={() => setShowContentFields(!showContentFields)}
                className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
                {showContentFields ? <EyeSlash className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {showContentFields ? "Hide" : "Show"} UI content fields
                <span className="text-[10px] text-muted-foreground/50">({contentFields.length})</span>
            </button>
            {!showContentFields && (
                <span className="text-[10px] text-muted-foreground/40 italic">
                    ZMCS configs include UI content fields (tooltips) that drive the calculator interface.
                </span>
            )}
        </div>
    ) : null;

    // If only one group (e.g., Metadata), skip the group headers
    if (groups.length <= 1) {
        return (
            <div>
                {contentToggle}
                <div className="divide-y divide-border/50">
                    {visibleFields.map((field, idx) => (
                        <FieldRow key={idx} field={field} />
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-8">
            {contentToggle}
            {groups.map((group) => (
                <div key={group.name}>
                    {/* Sub-group header */}
                    <div className="flex items-center gap-2 mb-4 pb-2 border-b border-primary/15">
                        {group.icon && (
                            <div className="p-1.5 rounded-md bg-primary/8">
                                <group.icon className="w-4 h-4 text-primary" weight="duotone" />
                            </div>
                        )}
                        <h4 className="text-xs font-bold uppercase tracking-wider text-primary/70">
                            {group.name}
                        </h4>
                        <span className="text-[10px] text-muted-foreground/50 ml-auto">
                            {group.fields.length} {group.fields.length === 1 ? "param" : "params"}
                        </span>
                    </div>
                    {/* Fields in this group */}
                    <div className="divide-y divide-border/40 pl-2 border-l-2 border-primary/10">
                        {group.fields.map((field, idx) => (
                            <FieldRow key={idx} field={field} />
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}

export function MethodologyZMCS() {
    const [searchParams, setSearchParams] = useSearchParams();
    const [copied, setCopied] = useState(false);
    const [activeTab, setActiveTab] = useState("assets");
    const location = useLocation();

    // Get preset from URL or default to 'bradford'
    const presetParam = searchParams.get("preset");
    const selectedPreset = (presetParam && ZAKAT_PRESETS[presetParam]) ? presetParam : "bradford";
    const selectedConfig = ZAKAT_PRESETS[selectedPreset];

    // Scroll to section if hash is present (handling hydration timing + field-level deep links)
    useEffect(() => {
        if (window.location.hash) {
            const id = window.location.hash.replace("#", "");
            // If hash contains a dot, it's a field path — find the right tab
            if (id.includes(".")) {
                const sectionId = ZMCS_DOCS.find(s =>
                    s.fields.some(f => f.path === id)
                )?.id;
                if (sectionId) {
                    setActiveTab(sectionId);
                }
            }
            setTimeout(() => {
                document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
            }, 200);
        }
    }, [location.hash]);

    const setSelectedPreset = (presetId: string) => {
        setSearchParams({ preset: presetId }, { replace: true });
    };

    const handleCopy = () => {
        // Copy the current URL with the preset param and hash
        const urlArgs = new URLSearchParams();
        urlArgs.set("preset", selectedPreset);
        const url = `${window.location.origin}${window.location.pathname}?${urlArgs.toString()}#presets`;
        navigator.clipboard.writeText(url);

        // Track the share event
        trackEvent(AnalyticsEvents.SHARE.METHODOLOGY_LINK, "share_click", selectedPreset);

        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleDownloadTemplate = () => {
        const jsonString = JSON.stringify(ZMCS_TEMPLATE, null, 2);
        const blob = new Blob([jsonString], { type: "application/json;charset=utf-8" });
        saveAs(blob, "zmcs.template.json");
    };

    const headerContent = (
        <div className="space-y-4">
            <Text variant="lead">
                The Zakat Methodology Configuration Standard (ZMCS) is the open data format powering ZakatFlow.
            </Text>
            <div className="flex flex-wrap gap-3">
                <Link to="/methodology/zmcs/contributing">
                    <Button variant="outline" className="gap-2">
                        <Code className="w-4 h-4" />
                        Contributor Guide
                    </Button>
                </Link>

                <Button variant="outline" className="gap-2" onClick={handleDownloadTemplate}>
                    <Database className="w-4 h-4" />
                    Download Schema (JSON)
                </Button>
            </div >
            <div className="bg-muted p-4 rounded-lg text-sm text-muted-foreground">
                <p className="font-bold text-foreground mb-1">Version Info</p>
                <p>ZMCS Standard: v1.1.0</p>
                <p>Engine Build: 2.1.0</p>
            </div>
        </div >
    );

    return (
        <ArticleLayout
            title="ZMCS Specification"
            description="The Zakat Methodology Configuration Standard — the open JSON schema powering ZakatFlow's multi-madhab calculation engine."
            urlPath="/methodology/zmcs"
            tocItems={tocItems}
            headerContent={headerContent}
        >
            {/* Section 1: Introduction */}
            <section id="what-is-zmcs" className="space-y-4 scroll-mt-24">
                <h2 className="text-2xl font-bold flex items-center gap-2">
                    <Database className="w-6 h-6 text-primary" />
                    What is ZMCS?
                </h2>
                <p className="leading-relaxed">
                    Zakat calculations define <strong>what</strong> assets are zakatable, at <strong>what</strong> rate, and which deductions apply.
                    Historically, these rules were hardcoded into calculators, forcing users into a "black box."
                </p>
                <p className="leading-relaxed">
                    <strong>ZMCS</strong> treats these rules as <em>data</em>, not code. It is a strictly typed JSON schema that defines every variable in the Zakat equation.
                    This allows us to:
                </p>
                <ul className="list-disc pl-6 space-y-2 text-muted-foreground">
                    <li>Support multiple Methodologies instantly.</li>
                    <li>Add new scholarly opinions without changing the calculation engine.</li>
                    <li>Enable scholars and communities to author, share, and verify their own configs.</li>
                </ul>
            </section>

            {/* Section 2: How It Works */}
            <section id="how-it-works" className="space-y-6 scroll-mt-24">
                <h2 className="text-2xl font-bold flex items-center gap-2">
                    <ShareNetwork className="w-6 h-6 text-primary" />
                    How It Works
                </h2>
                <p className="leading-relaxed">
                    The ZakatFlow engine reads the ZMCS config at runtime. Every parameter in the config corresponds to a decision point in the calculation.
                    When a user selects a methodology, the engine loads the corresponding JSON config and uses its values for all calculations — <strong>no code changes required</strong>.
                </p>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-lg">Config-Driven Architecture</CardTitle>
                        <CardDescription>
                            How a ZMCS configuration flows through the system from selection to result.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-3">
                            {[
                                { step: "1", title: "User selects a methodology", desc: "Or a scholar submits a new ZMCS config file." },
                                { step: "2", title: "Schema validation", desc: "The ZMCS loader validates the config against the Zod schema — invalid configs are caught before they reach the engine." },
                                { step: "3", title: "Engine reads config parameters", desc: "For each asset class, the engine reads: Is jewelry zakatable? At what rate? What proxy applies to passive investments? How are retirement accounts treated?" },
                                { step: "4", title: "Faithful calculation", desc: "The engine produces results faithful to that methodology's rulings. Only the numbers change — the output structure is identical regardless of which config was loaded." },
                            ].map(({ step, title, desc }) => (
                                <div key={step} className="flex gap-3 items-start">
                                    <div className="flex items-center justify-center w-7 h-7 rounded-full bg-primary/10 text-primary text-sm font-bold shrink-0">
                                        {step}
                                    </div>
                                    <div>
                                        <p className="font-semibold text-sm">{title}</p>
                                        <p className="text-sm text-muted-foreground">{desc}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>

                <div className="p-4 bg-muted/30 rounded-lg border border-border">
                    <h4 className="font-bold text-sm flex items-center gap-2 mb-2">
                        <CheckCircle weight="fill" className="w-4 h-4 text-primary" />
                        Automatic Scalability
                    </h4>
                    <p className="text-sm text-muted-foreground">
                        Adding a new methodology is as simple as creating a new JSON config file and registering it. The calculator automatically picks up the new config and applies it.
                        No new code paths, no if/else branches, no special cases. The ZMCS schema is exhaustive by design — every decision point the calculator encounters has a corresponding config field.
                    </p>
                </div>
            </section>

            {/* Section 2: Methodology Registry */}
            <section id="registry" className="space-y-6 scroll-mt-24">
                <h2 className="text-2xl font-bold flex items-center gap-2">
                    <ShieldCheck className="w-6 h-6 text-primary" />
                    Methodology Registry
                </h2>
                <p className="text-muted-foreground">
                    ZakatFlow maintains a curated registry of verified ZMCS configurations. These presets are tested against thousands of edge cases to ensure compliance with their source texts.
                </p>

                <Card>
                    <CardHeader>
                        <CardTitle>Official Calculation Standards</CardTitle>
                        <CardDescription>
                            Presets maintained by the ZakatFlow team based on authoritative scholarly sources.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Methodology</TableHead>
                                        <TableHead>Type</TableHead>
                                        <TableHead>Author / Source</TableHead>
                                        <TableHead className="text-right">Version</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {Object.values(ZAKAT_PRESETS)
                                        .sort((a, b) => (a.meta.tier === 'official' && b.meta.tier !== 'official') ? -1 : 1)
                                        .map((preset) => (
                                            <TableRow key={preset.meta.id}>
                                                <TableCell className="font-medium">
                                                    <div className="flex flex-col">
                                                        <span>{preset.meta.name}</span>
                                                        <span className="text-xs text-muted-foreground sr-only">{preset.meta.description}</span>
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    {preset.meta.tier === 'official' ? (
                                                        <Badge variant="default" className="bg-primary/10 text-primary border-primary/20 hover:bg-primary/20 flex w-fit gap-1 items-center pl-1 pr-2">
                                                            <CheckCircle weight="fill" className="w-3.5 h-3.5" /> Official
                                                        </Badge>
                                                    ) : (
                                                        <Badge variant="secondary" className="flex w-fit gap-1 items-center pl-1 pr-2">
                                                            <Users weight="duotone" className="w-3.5 h-3.5" /> Community
                                                        </Badge>
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-sm text-muted-foreground">
                                                    {preset.meta.author}
                                                    {preset.meta.reference && (
                                                        <div className="flex items-center gap-1 mt-0.5 text-xs text-primary">
                                                            <ShieldCheck weight="fill" className="w-3 h-3" />
                                                            Scholarly Source
                                                        </div>
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-right font-mono text-xs text-muted-foreground">
                                                    v{preset.meta.version}
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                </TableBody>
                            </Table>
                        </div>
                    </CardContent>
                </Card>

                <div className="p-4 bg-muted/30 rounded-lg border border-border flex gap-4 items-start mt-4">
                    <div className="p-2 bg-primary/10 rounded-full text-primary shrink-0">
                        <GitBranch size={24} weight="duotone" />
                    </div>
                    <div>
                        <h4 className="font-bold text-sm">Contribute & Verify</h4>
                        <p className="text-sm text-muted-foreground mt-1">
                            The ZMCS standard is designed to be extensible. New Madhab opinions or modern fatwas can be added as new configuration files without changing the core calculator engine code.
                            There are three ways to contribute: <strong>Web UI</strong> features, <strong>AI Agent</strong> tools (MCP), and <strong>ZMCS methodology presets</strong>.
                        </p>
                        <p className="text-sm text-muted-foreground mt-2">
                            We are actively seeking scholars and Islamic bodies to audit and verify existing methodology presets. To contribute a preset or submit a verification,
                            see our <a href="https://www.github.com/naheed/zakah" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">GitHub repository</a> and the{' '}
                            <Link to="/methodology/zmcs/contributing" className="text-primary hover:underline">ZMCS Contributor Guide</Link>.
                        </p>
                    </div>
                </div>
            </section>

            {/* Section 3: Configuration Reference */}
            <section id="config-reference" className="space-y-6 scroll-mt-24">
                <h2 className="text-2xl font-bold flex items-center gap-2">
                    <Code className="w-6 h-6 text-primary" />
                    Configuration Reference
                </h2>
                <p className="text-muted-foreground">
                    Explore the complete list of parameters available in the ZMCS standard.
                    These controls allow precise tuning of the engine to match any valid juristic opinion.
                </p>

                {/* Cross-link to methodology comparison */}
                <div className="flex items-center gap-2 p-3 bg-muted/30 rounded-lg border border-border/50 text-sm">
                    <Scales className="w-4 h-4 text-primary shrink-0" weight="duotone" />
                    <span className="text-muted-foreground">
                        Want to compare how different methodologies handle these parameters?
                        Use the{' '}
                        <Link to="/methodology" className="text-primary hover:underline font-medium">
                            Methodology Comparison
                        </Link>{' '}
                        tool for side-by-side analysis.
                    </span>
                </div>

                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                    <TabsList className="w-full justify-start h-auto flex-wrap gap-2 bg-transparent p-0 overflow-x-auto">
                        {ZMCS_DOCS.map((section) => (
                            <TabsTrigger
                                key={section.id}
                                value={section.id}
                                className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground border bg-background px-4 py-2 shrink-0"
                            >
                                {section.title}
                            </TabsTrigger>
                        ))}
                    </TabsList>

                    {ZMCS_DOCS.map((section) => (
                        <TabsContent key={section.id} value={section.id} className="mt-6 animate-in fade-in slide-in-from-top-2">
                            <Card>
                                <CardHeader>
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 rounded-lg bg-primary-container text-on-primary-container">
                                            {section.icon && <section.icon className="w-5 h-5" weight="fill" />}
                                        </div>
                                        <div>
                                            <CardTitle>{section.title} Schema</CardTitle>
                                            <CardDescription>{section.description}</CardDescription>
                                        </div>
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    <GroupedFields fields={section.fields} />
                                </CardContent>
                            </Card>
                        </TabsContent>
                    ))}
                </Tabs>
            </section>

            {/* Section 4: Preset Explorer */}
            <section id="presets" className="space-y-6 scroll-mt-24">
                <h2 className="text-2xl font-bold flex items-center gap-2">
                    <ShieldCheck className="w-6 h-6 text-primary" />
                    Preset Explorer
                </h2>
                <p className="text-muted-foreground">
                    Select a methodology to view its full JSON configuration. These are the standard configs loaded in the ZakatFlow engine.
                </p>

                {/* Compact preset chip selector */}
                <div className="flex flex-wrap gap-2">
                    {Object.entries(ZAKAT_PRESETS).map(([id, config]) => {
                        const isSelected = selectedPreset === id;
                        return (
                            <button
                                key={id}
                                onClick={() => setSelectedPreset(id)}
                                className={cn(
                                    "px-3.5 py-2 rounded-lg text-sm font-medium transition-all duration-150",
                                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
                                    isSelected
                                        ? "bg-primary text-primary-foreground shadow-sm"
                                        : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground border border-border/50"
                                )}
                            >
                                {config.meta.name}
                            </button>
                        );
                    })}
                </div>

                {/* Expanded detail panel for selected preset */}
                <Card className="animate-in fade-in slide-in-from-top-1 duration-200">
                    <CardContent className="pt-5 pb-4 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                            <div className="space-y-1 min-w-0">
                                <h3 className="font-bold text-lg leading-tight">{selectedConfig.meta.name}</h3>
                                <code className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded">{selectedPreset}</code>
                            </div>
                            <div className="flex items-center gap-2">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-8 gap-1.5 text-xs font-medium"
                                    onClick={handleCopy}
                                >
                                    {copied ? <Check className="w-3.5 h-3.5" /> : <ShareNetwork className="w-3.5 h-3.5" />}
                                    {copied ? "Copied" : "Share Preset"}
                                </Button>
                                <div className="shrink-0 w-6 h-6 rounded-full bg-primary flex items-center justify-center" title="Active Preset">
                                    <Check className="w-3.5 h-3.5 text-primary-foreground" weight="bold" />
                                </div>
                            </div>
                        </div>
                        <p className="text-sm text-muted-foreground leading-relaxed">
                            {selectedConfig.meta.description}
                        </p>
                        {selectedConfig.meta.tooltip && (
                            <div className="flex gap-2 items-start p-2 bg-muted/40 rounded text-xs text-muted-foreground border border-border/50">
                                <span className="shrink-0 font-bold uppercase tracking-wider text-[10px] pt-0.5 text-primary/70">Tooltip:</span>
                                <span>{selectedConfig.meta.tooltip}</span>
                            </div>
                        )}
                        {/* Quick comparison stats */}
                        <div className="pt-2 border-t border-border/40 grid grid-cols-3 gap-4 text-xs">
                            <div>
                                <span className="text-muted-foreground/60">Jewelry</span>
                                <p className="font-semibold mt-0.5">{selectedConfig.assets.precious_metals.jewelry.zakatable ? "Zakatable" : "Exempt"}</p>
                            </div>
                            <div>
                                <span className="text-muted-foreground/60">Debt Method</span>
                                <p className="font-semibold mt-0.5">{selectedConfig.liabilities.method.replace(/_/g, ' ')}</p>
                            </div>
                            <div>
                                <span className="text-muted-foreground/60">401k</span>
                                <p className="font-semibold mt-0.5">
                                    {selectedConfig.assets.retirement.zakatability === 'net_accessible' ? "Net accessible" :
                                        selectedConfig.assets.retirement.zakatability === 'exempt' ? "Exempt" :
                                            selectedConfig.assets.retirement.zakatability === 'full' ? "Full balance" :
                                                selectedConfig.assets.retirement.zakatability.replace(/_/g, ' ')}
                                </p>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* JSON viewer — using Prism syntax highlighter */}
                <div className="mt-4">
                    <JsonViewer
                        data={selectedConfig}
                        title={`${selectedConfig.meta.name} Configuration`}
                    />
                </div>
            </section>
        </ArticleLayout >
    );
}
