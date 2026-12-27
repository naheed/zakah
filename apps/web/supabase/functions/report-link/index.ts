import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCorsHeaders } from "../_shared/domainConfig.ts";
import { createDayKey, deriveLinkKey, firstOpenDay, lastDayFor, toDay } from "../_shared/reportLinks.ts";
import { countLater } from "../_shared/usageCounts.ts";

/**
 * Keys for the report links that AI assistants give. See _shared/reportLinks.ts.
 *
 * - { action: "today" } gives the MCP server the public key of the day.
 * - { action: "open", day, point } gives the browser the key of one link.
 * - { action: "turn-off", day, point } stops that link from opening. Everyone who has the link can do this.
 *
 * Never log or count anything from a request except its action: with the link, a point gives access to the report.
 */
serve(async (req) => {
  const headers = { ...getCorsHeaders(req.headers.get("origin")), "Content-Type": "application/json", "Cache-Control": "no-store" };
  if (req.method === "OPTIONS") return new Response(null, { headers });
  const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });

  let request: { action?: unknown; day?: unknown; point?: unknown } | null;
  try {
    request = await req.json();
  } catch {
    return answer({ error: "Invalid request" }, 400);
  }

  const database = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  /** Counts what was asked and how it went, and nothing about which link it was. */
  const count = (status: "ok" | "open" | "off" | "expired" | "damaged" | "error") => {
    const action = ({ today: "today", open: "open", "turn-off": "turn_off" } as Record<string, string>)[String(request?.action)];
    if (!action) return;
    countLater(database, {
      surface: action === "today" ? "mcp" : "web", metric_name: "report_link", dim_1: action, dim_2: status, error_count: status === "error" ? 1 : 0,
    });
  };
  const finish = (result: { status: "open" | "off" | "expired" | "damaged" } & Record<string, unknown>) => {
    count(result.status);
    return answer(result);
  };

  try {
    const supabase = database();
    const keys = () => supabase.from("report_link_keys");
    const today = toDay(Date.now());
    const firstDay = firstOpenDay(Date.now());

    // Also deletes the list of links from those days that were turned off
    const { error: deleteError } = await keys().delete().lt("day", firstDay);
    if (deleteError) console.error("Could not delete expired report link keys:", deleteError.message);

    if (request?.action === "today") {
      const read = () => keys().select("public_key").eq("day", today).maybeSingle();
      let { data, error } = await read();
      if (!data && !error) {
        // Two requests can both find no key. The first one to store its key wins, and both answer with that key.
        ({ error } = await keys().upsert({ day: today, ...await createDayKey() }, { onConflict: "day", ignoreDuplicates: true }));
        if (!error) ({ data, error } = await read());
      }
      if (error || !data) throw new Error(error?.message ?? "The new key is missing");
      count("ok");
      return answer({ day: today, publicKey: data.public_key });
    }

    const { action, day, point } = request ?? {};
    if ((action !== "open" && action !== "turn-off")
      || typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(day))
      || typeof point !== "string" || !/^[\w-]{43}$/.test(point)) {
      return answer({ error: "Invalid request" }, 400);
    }
    // Does not depend on the deletion above
    if (day < firstDay) return finish({ status: "expired" });

    const { data: key, error: keyError } = await keys().select("private_key").eq("day", day).maybeSingle();
    if (keyError) throw new Error(keyError.message);
    if (!key) return finish({ status: "damaged" });

    let linkKey: string;
    try {
      linkKey = await deriveLinkKey(key.private_key, point);
    } catch {
      return finish({ status: "damaged" });
    }

    if (action === "turn-off") {
      const { error } = await supabase.from("report_links_off").upsert({ day, point }, { onConflict: "day,point", ignoreDuplicates: true });
      if (error) throw new Error(error.message);
      return finish({ status: "off" });
    }

    const { data: off, error: offError } = await supabase.from("report_links_off").select("point").eq("day", day).eq("point", point).maybeSingle();
    if (offError) throw new Error(offError.message);
    return finish(off ? { status: "off" } : { status: "open", key: linkKey, lastDay: lastDayFor(day) });
  } catch (error) {
    console.error("Error in report-link:", error instanceof Error ? error.message : "unknown");
    count("error");
    return answer({ error: "Internal server error" }, 500);
  }
});
