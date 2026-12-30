import { useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { NotificationPanel, type NotificationView } from "@/components/NotificationPanel";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";

/**
 * Header bell for dashboard pages: unread badge, popover with the latest
 * notifications, and a Supabase realtime subscription on `public.notifications`
 * (column `user_id`) that refreshes both queries when a row changes.
 */
export function NotificationBell({ userId, className }: { userId: number; className?: string }) {
  const utils = trpc.useUtils();
  const [open, setOpen] = useState(false);
  const list = trpc.notifications.list.useQuery({ limit: 20 }, { enabled: open });
  const unread = trpc.notifications.unreadCount.useQuery(undefined, { refetchInterval: 60_000 });
  const markRead = trpc.notifications.markRead.useMutation({
    onSuccess: () => { void utils.notifications.list.invalidate(); void utils.notifications.unreadCount.invalidate(); void utils.dashboard.player.invalidate(); },
  });

  useEffect(() => {
    if (!userId || !supabaseConfigured) return;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    try {
      channel = supabase
        .channel(`notifications:user:${userId}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, () => {
          void utils.notifications.list.invalidate();
          void utils.notifications.unreadCount.invalidate();
        })
        .subscribe();
    } catch (error) {
      console.warn("[Notifications] realtime unavailable:", error);
      channel = null;
    }
    return () => {
      if (channel) void supabase.removeChannel(channel);
    };
  }, [userId, utils]);

  const count = unread.data ?? 0;
  const [rings, setRings] = useState(0);
  const lastCount = useRef<number | null>(null);
  useEffect(() => {
    if (unread.data === undefined) return;
    if (lastCount.current !== null && unread.data > lastCount.current) setRings(value => value + 1);
    lastCount.current = unread.data;
  }, [unread.data]);
  const items: NotificationView[] = (list.data ?? []).map((row: Record<string, any>) => ({ id: Number(row.id), kind: row.kind, title: row.title, body: row.body, href: row.href ?? null, readAt: row.readAt ?? null, createdAt: row.createdAt }));

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" aria-label={count ? `Notifications, ${count} unread` : "Notifications"} className={cn("relative grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-white/70 transition-colors hover:bg-white/[0.08] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-300", className)}>
          <Bell key={rings} className={cn("h-4 w-4", rings > 0 && "bell-ring")} />
          {count > 0 && <span key={count} className="bell-count absolute -right-1 -top-1 min-w-[18px] rounded-full bg-brand-300 px-1 py-px text-center text-xs font-bold leading-4 text-ink">{count > 99 ? "99+" : count}</span>}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={10} className="w-[min(92vw,380px)] border-0 bg-transparent p-0 shadow-none">
        <NotificationPanel
          notifications={items}
          loading={list.isLoading}
          onMarkAllRead={() => markRead.mutate({})}
          onMarkRead={id => markRead.mutate({ ids: [id] })}
          className="bg-arena-panel shadow-2xl shadow-black/50"
        />
      </PopoverContent>
    </Popover>
  );
}
