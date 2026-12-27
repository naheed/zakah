/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { Link, useSearchParams } from "react-router-dom";
import { Spinner, Warning } from "@phosphor-icons/react";
import { COUNTRIES, formatCurrency, ZAKAT_PRESETS } from "@zakatflow/core";
import { useAuth } from "@/hooks/useAuth";
import { useMetrics } from "@/hooks/useMetrics";
import { addUp, fillDays, getLatest, getReliability, getZakatDue, type Metrics as Totals, type Usage } from "@/lib/metrics";
import { clearReturnPath, returnAfterSignIn } from "@/lib/reportShares";
import { MessagePage } from "@/components/layout/MessagePage";
import { PageTitle } from "@/components/layout/PageTitle";
import { Bars, Days, Metric, Numbers, ReliabilityTable } from "@/components/metrics/Charts";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const VIEWS = { overview: "Overview", website: "Website", chat: "Chat", methods: "Methods" } as const;
const RANGES = [30, 90];
const DAY_MS = 24 * 60 * 60 * 1000;
const STEPS_OF_5 = "In steps of 5. Fewer than 5 are not shown.";

const PROBLEMS: Record<string, string> = {
  old_prices: "Gold and silver prices are more than a day old",
  fallback_prices: "Chat used fallback prices, because it could not load the current ones",
  chat_errors: "More than 25% of chat tool calls fail",
  unread_documents: "More than 8% of documents could not be read",
  report_link_errors: "Report links fail to open or turn off",
};
const NAMES: Record<string, string> = {
  web: "Website", chatgpt: "ChatGPT", claude: "Claude", gemini: "Gemini", cursor: "Cursor", mcp: "Other assistants",
  ok: "Read", limit: "Over the daily limit", google_busy: "Google was busy", google_error: "Google failed", unreadable: "Not readable", error: "Other error",
  managed: "We keep the key", cloud: "We keep the key, older accounts", sovereign: "Only the person has the key", local: "On their device", not_chosen: "Not chosen yet",
  bank_link_linked: "Linked", bank_link_failed: "Failed to link", bank_link_left_open: "Not ended yet",
  bank_disconnect_ended: "Ended by deleting all data", bank_disconnect_failed: "Failed to end",
  reached: "Reached the nisab", not_reached: "Below the nisab",
};
/** Codes that have no name here still make sense, such as "calculate_zakat" */
const getName = (code: string) => NAMES[code] ?? code.charAt(0).toUpperCase() + code.slice(1).replace(/_/g, " ");
const getMethodName = (code: string) => {
  const meta = Object.entries(ZAKAT_PRESETS).find(([id]) => id === code)?.[1].meta;
  return meta?.ui_label ?? meta?.name ?? getName(code);
};
const getCountryName = (code: string) => COUNTRIES.find(({ meta }) => meta.code.toLowerCase() === code)?.meta.name ?? getName(code);
const formatMonth = (month = "") => month && new Date(month).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const getCount = (rows: Usage[]) => rows.reduce((sum, row) => sum + row.count, 0);

interface ViewProps { totals: Totals; since: string }

function Overview({ totals, since }: ViewProps) {
  const estimates = totals.v_daily_calculations_by_surface;
  const months = [...new Set(totals.v_monthly_north_star.map(({ month }) => month))].sort().reverse();
  const invites = totals.v_monthly_invites;
  return (
    <>
      <Metric title="Estimates" isEmpty={estimates.length === 0}>
        <Days days={fillDays(estimates, since, new Date().toISOString().slice(0, 10))} unit="estimates" />
      </Metric>
      <Metric title="Where estimates are made" isEmpty={estimates.length === 0}>
        <Bars bars={addUp(estimates, row => row.surface, row => row.estimates)} getLabel={getName} />
      </Metric>
      <Metric title="By month" note="Zakat is rounded to $100 for each estimate, and left out for a place with fewer than 5 estimates in the month." isEmpty={months.length === 0}>
        <Numbers head={["Month", "Estimates", "Zakat due"]} rows={months.map(month => {
          const rows = totals.v_monthly_north_star.filter(row => row.month === month);
          const { amount, isAtLeast } = getZakatDue(rows);
          return [formatMonth(month), rows.reduce((sum, row) => sum + row.estimates, 0), amount === null ? "Too few to show" : `${formatCurrency(amount, "USD", 0)}${isAtLeast ? "+" : ""}`];
        })} />
      </Metric>
      <Metric title="People who came through an invite" note={STEPS_OF_5} isEmpty={invites.length === 0}>
        <Bars bars={invites.map(({ month, people_at_least }) => ({ name: month, value: people_at_least })).reverse()} getLabel={formatMonth} isAtLeast />
      </Metric>
    </>
  );
}

function Website({ totals }: ViewProps) {
  const usage = totals.v_daily_usage;
  const documents = usage.filter(row => row.metric_name === "document_read");
  const banks = usage.filter(row => row.metric_name.startsWith("bank_"));
  const features = getLatest(totals.v_monthly_feature_adoption);
  const years = totals.v_annual_hawl_retention;
  return (
    <>
      <Metric title="Documents read" isEmpty={documents.length === 0}>
        <ReliabilityTable name="Document" rows={getReliability(documents, row => row.dim_1)} getLabel={getName} />
      </Metric>
      <Metric title="How reading a document ended" isEmpty={documents.length === 0}>
        <Bars bars={addUp(documents, row => row.dim_2, row => row.count)} getLabel={getName} />
      </Metric>
      <Metric title="Bank connections" isEmpty={banks.length === 0}>
        <Bars bars={addUp(banks, row => `${row.metric_name}_${row.dim_1}`, row => row.count)} getLabel={getName} />
      </Metric>
      <Metric title={`Accounts that used a feature, ${formatMonth(features.month)}`} note={STEPS_OF_5} isEmpty={features.rows.length === 0}>
        <Bars bars={addUp(features.rows, row => row.feature, row => row.accounts_at_least)} getLabel={getName} isAtLeast />
      </Metric>
      <Metric title="Where accounts keep their data" note={STEPS_OF_5} isEmpty={totals.v_storage_and_encryption_modes.length === 0}>
        <Bars bars={addUp(totals.v_storage_and_encryption_modes, row => row.storage_mode, row => row.accounts_at_least)} getLabel={getName} isAtLeast />
      </Metric>
      <Metric title="Accounts that came back the next year" note={STEPS_OF_5} isEmpty={years.length === 0}>
        <Numbers head={["Year", "Saved a report", "Also the year before"]} rows={[...years].reverse().map(row => [String(row.year), `${row.accounts_at_least}+`, row.returning_at_least > 0 ? `${row.returning_at_least}+` : "Fewer than 5"])} />
      </Metric>
    </>
  );
}

function Chat({ totals }: ViewProps) {
  const usage = totals.v_daily_usage;
  const calls = usage.filter(row => row.metric_name === "tool_call");
  const signals = usage.filter(row => row.metric_name === "tool_signal");
  const links = usage.filter(row => row.metric_name === "report_link" && row.dim_1 !== "today");
  const limited = getCount(usage.filter(row => row.metric_name === "rate_limited"));
  const steps = [
    { name: "Step-by-step calculations started", value: getCount(calls.filter(row => row.dim_1 === "start_session")) },
    { name: "Report links made", value: getCount(signals.filter(row => row.dim_1 === "report_link")) },
    { name: "Report links opened", value: getCount(links.filter(row => row.dim_1 === "open" && row.dim_2 === "open")) },
    { name: "Report links turned off", value: getCount(links.filter(row => row.dim_1 === "turn_off" && row.dim_2 === "off")) },
    { name: "Expired report links opened", value: getCount(links.filter(row => row.dim_2 === "expired")) },
  ];
  return (
    <>
      <Metric title="Tool calls by assistant" note={limited > 0 && `${limited.toLocaleString("en-US")} more were refused, because one address sent too many.`} isEmpty={calls.length === 0}>
        <ReliabilityTable name="Assistant" rows={getReliability(calls, row => row.surface)} getLabel={getName} />
      </Metric>
      <Metric title="Tool calls by tool" note="An answer that asks for a correction counts as failed." isEmpty={calls.length === 0}>
        <ReliabilityTable name="Tool" rows={getReliability(calls, row => row.dim_1)} getLabel={getName} />
      </Metric>
      <Metric title="From chat to the report" isEmpty={steps.every(({ value }) => value === 0)}>
        <Bars bars={steps} getLabel={name => name} />
      </Metric>
      <Metric title="What answers had" isEmpty={signals.length === 0}>
        <Bars bars={addUp(signals, row => row.dim_1, row => row.count)} getLabel={getName} />
      </Metric>
    </>
  );
}

function Methods({ totals }: ViewProps) {
  const choices = (choice: string) => getLatest(totals.v_monthly_estimate_choices.filter(row => row.choice === choice));
  const show = (choice: string, title: string, getLabel: (code: string) => string) => {
    const { month, rows } = choices(choice);
    return (
      <Metric title={`${title}${month ? `, ${formatMonth(month)}` : ""}`} note={STEPS_OF_5} isEmpty={rows.length === 0}>
        <Bars bars={addUp(rows, row => row.value, row => row.estimates_at_least)} getLabel={getLabel} isAtLeast />
      </Metric>
    );
  };
  return (
    <>
      {show("method", "Estimates by method", getMethodName)}
      {show("country", "Estimates by country", getCountryName)}
      {show("nisab", "Estimates by nisab", getName)}
    </>
  );
}

const CONTENT = { overview: Overview, website: Website, chat: Chat, methods: Methods };

/** The product's totals, for the accounts in METRICS_ADMINS. See docs/analytics/METRIC_DICTIONARY.md. */
export default function Metrics() {
  const { user, loading } = useAuth();
  const [params, setParams] = useSearchParams();
  const days = RANGES.find(range => String(range) === params.get("days")) ?? RANGES[0];
  const view = Object.keys(VIEWS).find(name => name === params.get("view")) ?? "overview";
  const since = new Date(Date.now() - (days - 1) * DAY_MS).toISOString().slice(0, 10);
  const { data, isError, refetch } = useMetrics(user?.id, since);
  const change = (name: string, value: string) => setParams(before => { before.set(name, value); return before; }, { replace: true });
  useEffect(() => { if (user) clearReturnPath(); }, [user]);

  if (!loading && !user) {
    return (
      <MessagePage title="Metrics">
        <p className="mt-4 text-muted-foreground">Only the ZakatFlow team can open this page.</p>
        <Button asChild className="mt-8"><Link to="/auth" onClick={() => returnAfterSignIn("/metrics")}>Sign in</Link></Button>
      </MessagePage>
    );
  }
  if (data === "forbidden") {
    return <MessagePage title="Metrics"><p className="mt-4 text-muted-foreground">Only the ZakatFlow team can open this page. {user?.email} is not on the list.</p></MessagePage>;
  }
  if (isError) {
    return (
      <MessagePage title="Metrics">
        <p className="mt-4 text-muted-foreground">The metrics could not be loaded.</p>
        <Button className="mt-8" onClick={() => void refetch()}>Try again</Button>
      </MessagePage>
    );
  }

  const problems = data?.v_health.filter(({ is_now }) => is_now) ?? [];
  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <Helmet>
        <title>Metrics | ZakatFlow</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <PageTitle title="Metrics">
        <Select value={String(days)} onValueChange={value => change("days", value)}>
          <SelectTrigger aria-label="Period" className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>{RANGES.map(range => <SelectItem key={range} value={String(range)}>Last {range} days</SelectItem>)}</SelectContent>
        </Select>
      </PageTitle>
      {problems.length > 0 && (
        <ul className="mb-8 space-y-2 text-destructive">
          {problems.map(({ problem }) => <li key={problem} className="flex gap-2"><Warning className="mt-1 h-4 w-4 shrink-0" />{PROBLEMS[problem] ?? getName(problem)}</li>)}
        </ul>
      )}
      <Tabs value={view} onValueChange={value => change("view", value)}>
        <TabsList>{Object.entries(VIEWS).map(([name, label]) => <TabsTrigger key={name} value={name}>{label}</TabsTrigger>)}</TabsList>
        {Object.entries(CONTENT).map(([name, Content]) => (
          <TabsContent key={name} value={name} className="mt-8 space-y-12">
            {data ? <Content totals={data} since={since} /> : <Spinner aria-label="Loading" className="mx-auto h-8 w-8 animate-spin text-primary" />}
          </TabsContent>
        ))}
      </Tabs>
    </main>
  );
}
