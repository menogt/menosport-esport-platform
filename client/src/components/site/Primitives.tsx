import type { ReactNode } from "react";
import { Link } from "wouter";
import type { LucideIcon } from "lucide-react";
import { CountUp } from "@/fx/CountUp";
import { SliceText } from "@/fx/SliceText";
import { cn } from "@/lib/utils";

/** Page title with an optional description and one action. */
export function PageHeading({ title, description, action, className }: { title: ReactNode; description?: ReactNode; action?: { label: string; href: string } | ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-5 md:flex-row md:items-end md:justify-between", className)}>
      <div className="max-w-3xl">
        <h1 className="text-5xl font-extrabold leading-[0.9] text-white md:text-7xl"><SliceText whenVisible>{title}</SliceText></h1>
        {description && <p className="mt-4 max-w-[60ch] text-base leading-7 text-white/70">{description}</p>}
      </div>
      {action && (typeof action === "object" && action !== null && "href" in action ? <Link href={action.href} className="text-link">{action.label}</Link> : action)}
    </div>
  );
}

export function SectionTitle({ title, action, className }: { title: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-end justify-between gap-4", className)}>
      <h2 className="text-3xl font-bold leading-none text-white md:text-4xl"><SliceText whenVisible>{title}</SliceText></h2>
      {action}
    </div>
  );
}

/** One option in a row of filters. */
export function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick} className={cn("min-h-10 rounded-md px-4 text-sm font-medium transition-colors", active ? "bg-brand-300 text-ink" : "bg-arena-lift text-white/85 hover:text-white")}>
      {children}
    </button>
  );
}

export function EmptyState({ icon: Icon, title, description, action, className }: { icon?: LucideIcon; title: string; description?: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("grid place-items-center rounded-3xl border border-dashed border-white/25 px-6 py-14 text-center", className)}>
      <div className="max-w-sm">
        {Icon && <Icon className="mx-auto h-8 w-8 text-white/70" />}
        <p className="mt-4 text-base font-semibold text-white">{title}</p>
        {description && <p className="mt-2 text-sm leading-6 text-white/70">{description}</p>}
        {action && <div className="mt-5 flex justify-center">{action}</div>}
      </div>
    </div>
  );
}

/** Surface for a group of related content. `eyebrow` names what the title is ("Organizer", "Your status"). */
export function Panel({ children, className, title, eyebrow, action }: { children: ReactNode; className?: string; title?: ReactNode; eyebrow?: string; action?: ReactNode }) {
  return (
    <section className={cn("rounded-3xl bg-arena-panel p-5 md:p-6", className)}>
      {(title || eyebrow || action) && (
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            {eyebrow && <p className="text-sm text-white/70">{eyebrow}</p>}
            {title && <h3 className="mt-0.5 text-2xl font-bold leading-tight text-white">{title}</h3>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, hint, className }: { label: string; value: ReactNode; hint?: ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-2xl bg-arena-panel p-4", className)}>
      <p className="text-sm text-white/70">{label}</p>
      <p className="mt-1.5 font-display text-3xl font-bold leading-none text-white"><CountUp value={value} /></p>
      {hint && <p className="mt-2 text-sm text-white/70">{hint}</p>}
    </div>
  );
}

export function SkeletonBlock({ className }: { className?: string }) {
  return <div className={cn("scan rounded-2xl bg-arena-panel", className)} />;
}

export function ErrorNotice({ message, className }: { message: string; className?: string }) {
  return <div role="alert" className={cn("rounded-2xl border border-red-400/50 bg-red-400/15 px-4 py-3 text-sm text-red-100", className)}>{message}</div>;
}
