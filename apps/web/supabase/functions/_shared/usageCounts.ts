/**
 * Counts how ZakatFlow is used, as totals per day. See docs/analytics/METRIC_DICTIONARY.md.
 *
 * Never pass anything that a person entered or that names a person, a session, a document or a link.
 * The database refuses labels that are not short codes.
 */

export interface Count {
  event_date: string;
  surface: string;
  metric_name: string;
  dim_1?: string;
  dim_2?: string;
  count?: number;
  error_count?: number;
  total_ms?: number;
}

interface Database {
  rpc(name: string, args: Record<string, unknown>): PromiseLike<{ error: { message: string } | null }>;
}

export const getDay = () => new Date().toISOString().slice(0, 10);

/** The value if it is on the list, and otherwise "other", so that no other text is stored. */
export const oneOf = (list: readonly string[], value: unknown) => typeof value === "string" && list.includes(value) ? value : "other";

/** Never throws. Says whether the counts were added. */
export async function addCounts(database: () => Database, counts: Count[]): Promise<boolean> {
  try {
    const { error } = await database().rpc("increment_counters", { p_counts: counts });
    if (!error) return true;
  } catch {
    // Says the same as an error in the answer
  }
  console.error("Could not add to the usage counts");
  return false;
}

/** Adds one count after the answer is sent, so that nobody waits for it. */
export function countLater(database: () => Database, count: Omit<Count, "event_date">): void {
  const added = addCounts(database, [{ event_date: getDay(), ...count }]);
  const { EdgeRuntime } = globalThis as { EdgeRuntime?: { waitUntil(work: Promise<unknown>): void } };
  EdgeRuntime?.waitUntil(added);
}
