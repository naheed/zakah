/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/runtimeClient";
import type { Metrics } from "@/lib/metrics";

/** The totals since a day, or "forbidden" for an account that may not see them. */
export function useMetrics(userId: string | undefined, since: string) {
  return useQuery({
    queryKey: ["metrics", userId, since],
    enabled: !!userId,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async (): Promise<Metrics | "forbidden"> => {
      const { data, error } = await supabase.functions.invoke("metrics", { body: { since } });
      if (error?.context?.status === 403) return "forbidden";
      if (error || !data?.v_health) throw new Error("The metrics could not be loaded");
      return data as Metrics;
    },
  });
}
