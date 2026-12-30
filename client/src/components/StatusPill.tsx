import { cn } from "@/lib/utils";
import { MATCH_STATUS_LABELS, REPORT_STATUS_LABELS, TOURNAMENT_STATUS_LABELS } from "@shared/arena";

// Solid accent = something to act on or watch. Outline = waiting or a problem. Neutral = done.
const NEUTRAL = "bg-arena-bg text-white/85 ring-1 ring-inset ring-white/15";
const OPEN = "bg-brand-300 text-ink";
const LIVE = "bg-live text-ink";
const INFO = "bg-home text-ink";
const WAITING = "bg-arena-bg text-brand-300 ring-1 ring-inset ring-brand-300";
const ALERT = "bg-arena-bg text-red-200 ring-1 ring-inset ring-live";

const TONES: Record<string, string> = {
  // tournaments and matches
  draft: NEUTRAL, upcoming: NEUTRAL, completed: NEUTRAL, cancelled: ALERT,
  registration: OPEN, checkin: INFO, live: LIVE, waiting: WAITING, disputed: ALERT,
  // registrations, reports, payouts, payments
  pending: WAITING, waiting_confirmation: WAITING, under_review: WAITING,
  confirmed: OPEN, checked_in: OPEN, paid: OPEN, succeeded: OPEN, resolved: OPEN, ready: OPEN,
  submitted: INFO, processing: INFO, admin_resolved: INFO,
  withdrawn: NEUTRAL, refunded: NEUTRAL, disconnected: NEUTRAL,
  failed: ALERT, open: ALERT, error: ALERT,
};

const LABELS: Record<string, string> = {
  ...TOURNAMENT_STATUS_LABELS,
  ...MATCH_STATUS_LABELS,
  ...REPORT_STATUS_LABELS,
  pending: "Pending",
  confirmed: "Confirmed",
  checked_in: "Checked in",
  withdrawn: "Withdrawn",
  processing: "Processing",
  paid: "Paid",
  succeeded: "Succeeded",
  failed: "Failed",
  refunded: "Refunded",
  open: "Open",
  under_review: "Under review",
  resolved: "Resolved",
  ready: "Ready",
  disconnected: "Disconnected",
  error: "Error",
};

export function StatusPill({ status, label, className, pulse }: { status: string; label?: string; className?: string; pulse?: boolean }) {
  return (
    <span className={cn("inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold leading-4", TONES[status] ?? NEUTRAL, className)}>
      {(status === "live" || pulse) && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />}
      {label ?? LABELS[status] ?? status.replace(/_/g, " ")}
    </span>
  );
}
