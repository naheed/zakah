/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
/** What the Edge Function "metrics" answers. docs/analytics/METRIC_DICTIONARY.md explains every view. */
export interface Usage {
  event_date: string;
  surface: string;
  metric_name: string;
  dim_1: string;
  dim_2: string;
  count: number;
  error_count: number;
  average_ms: number | null;
}

export interface Metrics {
  v_health: { problem: string; is_now: boolean }[];
  v_daily_calculations_by_surface: { event_date: string; surface: string; estimates: number }[];
  v_monthly_north_star: { month: string; surface: string; estimates: number; zakat_due_usd: number | null }[];
  v_monthly_estimate_choices: { month: string; choice: "method" | "country" | "nisab"; value: string; estimates_at_least: number }[];
  v_daily_usage: Usage[];
  v_storage_and_encryption_modes: { storage_mode: string; accounts_at_least: number }[];
  v_monthly_feature_adoption: { month: string; feature: string; accounts_at_least: number }[];
  v_annual_hawl_retention: { year: number; accounts_at_least: number; returning_at_least: number }[];
  v_monthly_invites: { month: string; people_at_least: number }[];
}

export interface Bar { name: string; value: number }

/** Adds up the rows with the same name, and puts the largest first. */
export function addUp<Row>(rows: Row[], getName: (row: Row) => string, getValue: (row: Row) => number): Bar[] {
  const totals = new Map<string, number>();
  for (const row of rows) totals.set(getName(row), (totals.get(getName(row)) ?? 0) + getValue(row));
  return [...totals].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
}

export interface Reliability { name: string; count: number; errors: number; averageMs: number | null }

/** How often each kind was used, how often it failed and how long it took. */
export function getReliability(rows: Usage[], getName: (row: Usage) => string): Reliability[] {
  return addUp(rows, getName, row => row.count).map(({ name, value }) => {
    const own = rows.filter(row => getName(row) === name);
    const timed = own.filter(row => row.average_ms !== null);
    const calls = timed.reduce((sum, row) => sum + row.count, 0);
    return {
      name, count: value,
      errors: own.reduce((sum, row) => sum + row.error_count, 0),
      averageMs: calls > 0 ? timed.reduce((sum, row) => sum + row.average_ms! * row.count, 0) / calls : null,
    };
  });
}

/** Every day from the first to the last, also the days without a row. */
export function fillDays(rows: { event_date: string; estimates: number }[], since: string, until: string): Bar[] {
  const counted = new Map(addUp(rows, row => row.event_date, row => row.estimates).map(({ name, value }) => [name, value]));
  const days: Bar[] = [];
  for (const day = new Date(since); day.toISOString().slice(0, 10) <= until; day.setUTCDate(day.getUTCDate() + 1)) {
    const name = day.toISOString().slice(0, 10);
    days.push({ name, value: counted.get(name) ?? 0 });
  }
  return days;
}

/** The rows of the newest month that has any. Numbers in steps of 5 must not be added up over months. */
export function getLatest<Row extends { month: string }>(rows: Row[]): { month: string | undefined; rows: Row[] } {
  const month = rows.map(row => row.month).sort().at(-1);
  return { month, rows: rows.filter(row => row.month === month) };
}

/** The Zakat of a month over all places. The database leaves it out where there were fewer than 5 estimates, so a sum can be too low. */
export function getZakatDue(rows: { zakat_due_usd: number | null }[]): { amount: number | null; isAtLeast: boolean } {
  const known = rows.flatMap(row => row.zakat_due_usd ?? []);
  return { amount: known.length > 0 ? known.reduce((sum, amount) => sum + amount, 0) : null, isAtLeast: known.length < rows.length };
}
