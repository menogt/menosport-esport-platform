import { useEffect, useRef } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase, supabaseConfigured } from "@/lib/supabase";

export type RealtimeTableSubscription = {
  /** Table in the `public` schema, e.g. "matches". */
  table: string;
  /** Postgres changes filter, e.g. "tournament_id=eq.12". */
  filter?: string;
};

/**
 * Subscribe to Supabase `postgres_changes` for one or more public tables and
 * call `onChange` whenever a row changes. The subscription is torn down on
 * cleanup and re-created only when the table/filter list changes. If the
 * Supabase client is not available (unconfigured environment, blocked
 * websocket) the hook silently does nothing so pages still render.
 */
export function useRealtimeTables(subscriptions: RealtimeTableSubscription[], onChange: () => void, enabled = true) {
  const handler = useRef(onChange);
  handler.current = onChange;
  const key = JSON.stringify(subscriptions);

  useEffect(() => {
    if (!enabled || !subscriptions.length || !supabaseConfigured) return;
    let channel: RealtimeChannel | null = null;
    try {
      if (!supabase || typeof supabase.channel !== "function") return;
      channel = supabase.channel(`rt:${key}:${Math.random().toString(36).slice(2, 8)}`);
      for (const subscription of subscriptions) {
        channel.on("postgres_changes", { event: "*", schema: "public", table: subscription.table, filter: subscription.filter }, () => handler.current());
      }
      channel.subscribe();
    } catch {
      channel = null;
    }
    return () => {
      if (!channel) return;
      try {
        void supabase.removeChannel(channel);
      } catch {
        /* ignore teardown errors */
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled]);
}
