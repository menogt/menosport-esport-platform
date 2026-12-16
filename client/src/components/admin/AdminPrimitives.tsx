import type { ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ErrorNotice, SkeletonBlock } from "@/components/site/Primitives";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";

/** Shared input styling for admin forms (dark surface, lime focus). */
export const inputClass = "h-10 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 text-sm text-white placeholder:text-white/30 focus-visible:border-lime-300/60 focus-visible:outline-none focus-visible:ring-0";
export const textareaClass = "min-h-[96px] w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-white placeholder:text-white/30 focus-visible:border-lime-300/60 focus-visible:outline-none";
export const cellClass = "whitespace-nowrap py-3 pr-4 align-middle text-sm text-white/75";
export const primaryButton = "bg-lime-300 text-black hover:bg-lime-200";
export const ghostButton = "border-white/10 bg-white/[0.04] text-white hover:bg-white/[0.08]";
export const dangerButton = "border-red-400/30 bg-red-400/10 text-red-200 hover:bg-red-400/20";

export function formatDateTime(value: Date | string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleString([], { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

/** Local `datetime-local` value for a stored timestamp (empty when null). */
export function toLocalInput(value: Date | string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export const optionalText = (value: string) => (value.trim() ? value.trim() : undefined);
export const optionalId = (value: string) => (value.trim() ? Number(value) : null);

export function AdminSection({ title, description, action, children }: { title: string; description?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-[-0.04em] text-white">{title}</h2>
          {description && <p className="mt-1 text-sm text-white/45">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-white/10 bg-white/[0.02] p-3">{children}</div>;
}

export function Field({ label, children, className, hint }: { label: string; children: ReactNode; className?: string; hint?: string }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/45">{label}</Label>
      {children}
      {hint && <p className="text-[11px] text-white/35">{hint}</p>}
    </div>
  );
}

export function SelectField({ value, onChange, options, placeholder, allLabel, className }: { value: string; onChange: (value: string) => void; options: ReadonlyArray<string | { value: string; label: string }>; placeholder?: string; allLabel?: string; className?: string }) {
  const ALL = "__all__";
  return (
    <Select value={value || (allLabel ? ALL : "")} onValueChange={next => onChange(next === ALL ? "" : next)}>
      <SelectTrigger className={cn("h-10 w-full rounded-xl border-white/10 bg-white/[0.04] text-white", className)}><SelectValue placeholder={placeholder ?? "Select"} /></SelectTrigger>
      <SelectContent className="border-white/10 bg-[#101510] text-white">
        {allLabel && <SelectItem value={ALL}>{allLabel}</SelectItem>}
        {options.map(option => { const item = typeof option === "string" ? { value: option, label: option.replace(/_/g, " ") } : option; return <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>; })}
      </SelectContent>
    </Select>
  );
}

/** Wide data table; always horizontally scrollable so the page never scrolls sideways. */
export function AdminTable({ columns, children, loading, error, empty, minWidth = 760 }: { columns: string[]; children: ReactNode; loading?: boolean; error?: string | null; empty?: boolean; minWidth?: number }) {
  if (error) return <ErrorNotice message={error} />;
  if (loading) return <div className="space-y-2"><SkeletonBlock className="h-10" /><SkeletonBlock className="h-10" /><SkeletonBlock className="h-10" /></div>;
  return (
    <div className="overflow-x-auto rounded-2xl border border-white/10 bg-white/[0.02]">
      <table className="w-full text-left" style={{ minWidth }}>
        <thead className="border-b border-white/10 font-mono text-[9px] uppercase tracking-[0.18em] text-white/40">
          <tr>{columns.map(column => <th key={column} className="whitespace-nowrap px-4 py-3 font-medium first:pl-4">{column}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-white/[0.06] [&_td]:px-4 [&_td]:py-3 [&_td]:align-middle [&_td]:text-sm [&_td]:text-white/75">
          {empty ? <tr><td colSpan={columns.length} className="py-10 text-center text-xs text-white/40">Nothing to show.</td></tr> : children}
        </tbody>
      </table>
    </div>
  );
}

export function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel = "Confirm", pending, destructive, onConfirm, children }: { open: boolean; onOpenChange: (open: boolean) => void; title: string; description?: ReactNode; confirmLabel?: string; pending?: boolean; destructive?: boolean; onConfirm: () => void; children?: ReactNode }) {
  return (
    <Dialog open={open} onOpenChange={next => { if (!pending) onOpenChange(next); }}>
      <DialogContent className="border-white/10 bg-[#0d110d] text-white sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display tracking-[-0.03em]">{title}</DialogTitle>
          {description && <DialogDescription className="text-white/55">{description}</DialogDescription>}
        </DialogHeader>
        {children}
        <DialogFooter>
          <Button variant="outline" disabled={pending} onClick={() => onOpenChange(false)} className={ghostButton}>Cancel</Button>
          <Button disabled={pending} onClick={onConfirm} className={destructive ? dangerButton : primaryButton}>{pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{confirmLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function FormDialog({ open, onOpenChange, title, description, submitLabel = "Save", pending, onSubmit, children, wide }: { open: boolean; onOpenChange: (open: boolean) => void; title: string; description?: ReactNode; submitLabel?: string; pending?: boolean; onSubmit: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <Dialog open={open} onOpenChange={next => { if (!pending) onOpenChange(next); }}>
      <DialogContent className={cn("max-h-[90vh] overflow-y-auto border-white/10 bg-[#0d110d] text-white", wide ? "sm:max-w-2xl" : "sm:max-w-lg")}>
        <form onSubmit={event => { event.preventDefault(); onSubmit(); }} className="space-y-5">
          <DialogHeader>
            <DialogTitle className="font-display tracking-[-0.03em]">{title}</DialogTitle>
            {description && <DialogDescription className="text-white/55">{description}</DialogDescription>}
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">{children}</div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={() => onOpenChange(false)} className={ghostButton}>Cancel</Button>
            <Button type="submit" disabled={pending} className={primaryButton}>{pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{submitLabel}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Simple 30-day bar sparkline without a chart library. */
export function BarSeries({ title, points, format = (n: number) => String(n) }: { title: string; points: Array<{ date: string; count: number }>; format?: (n: number) => string }) {
  const max = Math.max(1, ...points.map(point => point.count));
  const total = points.reduce((sum, point) => sum + point.count, 0);
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/45">{title}</p>
        <p className="font-display text-xl font-semibold tracking-[-0.03em] text-white">{format(total)}</p>
      </div>
      <div className="mt-4 flex h-24 items-end gap-[3px]">
        {points.map(point => (
          <div key={point.date} className="group relative flex-1" title={`${point.date}: ${format(point.count)}`}>
            <div className="w-full rounded-sm bg-lime-300/25 transition-colors group-hover:bg-lime-300" style={{ height: `${Math.max(3, Math.round((point.count / max) * 100))}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between font-mono text-[9px] uppercase tracking-[0.16em] text-white/30"><span>{points[0]?.date ?? ""}</span><span>{points[points.length - 1]?.date ?? ""}</span></div>
    </div>
  );
}

export function IdChip({ children }: { children: ReactNode }) {
  return <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-white/60">{children}</span>;
}

/** Shared tournament selector options for admin filters and forms. */
export function useTournamentOptions() {
  const tournaments = trpc.admin.tournaments.list.useQuery({});
  return { options: (tournaments.data ?? []).map(item => ({ value: String(item.id), label: `${item.name} · ${item.status}` })), loading: tournaments.isLoading };
}

/** Shared clan selector options for admin forms. */
export function useClanOptions() {
  const clans = trpc.admin.clans.list.useQuery({});
  return { options: (clans.data ?? []).map(item => ({ value: String(item.id), label: `${item.tag} · ${item.name}` })), loading: clans.isLoading };
}
