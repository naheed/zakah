import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCorsHeaders } from "../_shared/domainConfig.ts";
import { createDayKey, deriveLinkKey, firstOpenDay, lastDayFor, toDay } from "../_shared/reportLinks.ts";

/**
 * Keys for the report links that AI assistants give. See _shared/reportLinks.ts.
 *
 * - { action: "today" } gives the MCP server the public key of the day.
 * - { action: "open", day, point } gives the browser the key of one link.
 * - { action: "turn-off", day, point } stops that link from opening. Everyone who has the link can do this.
 *
 * Never log a request: with the link, a point gives access to the report.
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

  try {
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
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
      return answer({ day: today, publicKey: data.public_key });
    }

    const { action, day, point } = request ?? {};
    if ((action !== "open" && action !== "turn-off")
      || typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(day))
      || typeof point !== "string" || !/^[\w-]{43}$/.test(point)) {
      return answer({ error: "Invalid request" }, 400);
    }
    // Does not depend on the deletion above
    if (day < firstDay) return answer({ status: "expired" });

    const { data: key, error: keyError } = await keys().select("private_key").eq("day", day).maybeSingle();
    if (keyError) throw new Error(keyError.message);
    if (!key) return answer({ status: "damaged" });

    let linkKey: string;
    try {
      linkKey = await deriveLinkKey(key.private_key, point);
    } catch {
      return answer({ status: "damaged" });
    }

    if (action === "turn-off") {
      const { error } = await supabase.from("report_links_off").upsert({ day, point }, { onConflict: "day,point", ignoreDuplicates: true });
      if (error) throw new Error(error.message);
      return answer({ status: "off" });
    }

    const { data: off, error: offError } = await supabase.from("report_links_off").select("point").eq("day", day).eq("point", point).maybeSingle();
    if (offError) throw new Error(offError.message);
    return answer(off ? { status: "off" } : { status: "open", key: linkKey, lastDay: lastDayFor(day) });
  } catch (error) {
    console.error("Error in report-link:", error instanceof Error ? error.message : "unknown");
    return answer({ error: "Internal server error" }, 500);
  }
});
