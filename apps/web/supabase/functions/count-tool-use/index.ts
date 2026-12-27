/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SURFACES, TOOL_METRICS } from "../_shared/toolUse.ts";
import { addCounts, type Count, getDay } from "../_shared/usageCounts.ts";

/**
 * Adds what the chat server has counted since its last request. See apps/mcp-server/src/tool_use.ts.
 *
 * Like the public totals, it needs no secret, so a person could send false counts. That is why it accepts only
 * the labels in _shared/toolUse.ts and recent days, and why nothing that people see is worked out from it.
 */
const MAX_COUNTS = 500;
const MAX_CALLS = 10_000;
const MAX_MS = 10 * 60 * 1000;
const DAYS_BACK = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

const isWhole = (value: unknown, min: number, max: number): value is number => Number.isInteger(value) && (value as number) >= min && (value as number) <= max;

function read(sent: Partial<Count> | null): Count | null {
  const { event_date, surface, metric_name, dim_1 = "", dim_2 = "", count, error_count = 0, total_ms = 0 } = sent ?? {};
  const labels = Object.hasOwn(TOOL_METRICS, String(metric_name)) ? TOOL_METRICS[metric_name!] : undefined;
  if (typeof event_date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(event_date)
    || event_date > getDay() || event_date < new Date(Date.now() - DAYS_BACK * DAY_MS).toISOString().slice(0, 10)
    || !SURFACES.includes(surface!) || !labels?.[0].includes(dim_1) || !labels[1].includes(dim_2)
    || !isWhole(count, 1, MAX_CALLS) || !isWhole(error_count, 0, count) || !isWhole(total_ms, 0, count * MAX_MS)
    || Number.isNaN(Date.parse(event_date))) return null;
  return { event_date, surface: surface!, metric_name: metric_name!, dim_1, dim_2, count, error_count, total_ms };
}

serve(async (req) => {
  const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  const body = await req.json().catch(() => null);
  if (!Array.isArray(body?.counts) || body.counts.length > MAX_COUNTS) return answer({ error: "Invalid request" }, 400);

  // A newer chat server can send a label that this function doesn't know yet. The rest still counts.
  const counts = body.counts.map(read).filter((count: Count | null) => count !== null) as Count[];
  const database = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  if (counts.length > 0 && !await addCounts(database, counts)) return answer({ error: "Internal server error" }, 500);
  return answer({ added: counts.length });
});
