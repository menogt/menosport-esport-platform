import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Globe, ImagePlus, Lock, LockOpen, Trash2, X, Youtube } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useUpload, type UploadBucket } from "@/hooks/useUpload";
import { cn } from "@/lib/utils";

/** Small helpers shared by the team and clan pages (public profiles and dashboards). */

export type SocialMap = { twitter?: string; instagram?: string; youtube?: string; tiktok?: string; discord?: string };
export const SOCIAL_KEYS = ["twitter", "instagram", "youtube", "tiktok", "discord"] as const;
export type SocialKey = (typeof SOCIAL_KEYS)[number];

export const SOCIAL_LABELS: Record<SocialKey, string> = { twitter: "X / Twitter", instagram: "Instagram", youtube: "YouTube", tiktok: "TikTok", discord: "Discord" };

export const REGIONS = ["SEA", "NA", "EU", "SA", "OCE", "MENA", "APAC"] as const;

/** Route param for `/clans/:slug` may be a numeric id or a clan tag. */
export function parseClanSlug(slug: string | undefined): { clanId: number } | { tag: string } | null {
  const value = (slug ?? "").trim();
  if (!value) return null;
  if (/^\d+$/.test(value)) return { clanId: Number(value) };
  return { tag: value.toUpperCase().slice(0, 8) };
}

export function normalizeSocialUrl(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed.replace(/^\/+/, "")}`;
}

export function socialEntries(socials: Record<string, string | undefined> | null | undefined) {
  return SOCIAL_KEYS.map(key => ({ key, label: SOCIAL_LABELS[key], url: normalizeSocialUrl(socials?.[key]) })).filter((entry): entry is { key: SocialKey; label: string; url: string } => Boolean(entry.url));
}

export function SocialLinksRow({ socials, className }: { socials: Record<string, string | undefined> | null | undefined; className?: string }) {
  const entries = socialEntries(socials);
  if (!entries.length) return null;
  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {entries.map(entry => (
        <a key={entry.key} href={entry.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-white/70 transition-colors hover:border-brand-300/40 hover:text-brand-200">
          {entry.key === "youtube" ? <Youtube className="h-3 w-3" /> : <Globe className="h-3 w-3" />}
          {entry.label}
        </a>
      ))}
    </div>
  );
}

export function LineupLockBadge({ lockedAt, className }: { lockedAt: Date | string | null | undefined; className?: string }) {
  const locked = Boolean(lockedAt);
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold", locked ? "border-orange-300/40 bg-orange-300/10 text-orange-200" : "border-brand-300/40 bg-brand-300/10 text-brand-200", className)}>
      {locked ? <Lock className="h-3 w-3" /> : <LockOpen className="h-3 w-3" />}
      {locked ? "Lineup locked" : "Lineup open"}
    </span>
  );
}

export function RoleBadge({ role, className }: { role: string | null | undefined; className?: string }) {
  if (!role) return null;
  const tone = role === "owner" || role === "captain" ? "border-brand-300/30 bg-brand-300/10 text-brand-200" : role === "manager" ? "border-sky-300/30 bg-sky-300/10 text-sky-200" : "border-white/10 bg-white/[0.04] text-white/70";
  return <span className={cn("inline-flex rounded-md border px-1.5 py-0.5 text-xs font-bold", tone, className)}>{role}</span>;
}

/** Initials avatar for a player row. */
export function PersonAvatar({ name, avatarUrl, className }: { name: string; avatarUrl?: string | null; className?: string }) {
  return (
    <span className={cn("grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-white/[0.08] text-xs font-bold text-white/70", className)}>
      {avatarUrl ? <img src={avatarUrl} alt={name} className="h-full w-full object-cover" loading="lazy" /> : name.slice(0, 2).toUpperCase()}
    </span>
  );
}

export const fieldClass = "mt-2 border-white/10 bg-white/[0.04] text-white placeholder:text-white/65";
export const selectClass = "mt-2 h-10 w-full rounded-md border border-white/10 bg-arena-bg px-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-brand-300/60 [&>option]:bg-arena-panel";

/** Image field backed by Supabase Storage through `useUpload`. Calls `onChange` with the public URL (or "" when cleared). */
export function AssetUploadField({ label, bucket, value, onChange, hint, aspect = "square" }: { label: string; bucket: UploadBucket; value: string; onChange: (url: string) => void; hint?: string; aspect?: "square" | "wide" }) {
  const { upload, isUploading, error } = useUpload(bucket);
  const inputRef = useRef<HTMLInputElement>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setLocalError(null);
    try {
      const url = await upload(file);
      onChange(url);
    } catch (caught) {
      setLocalError(caught instanceof Error ? caught.message : "Upload failed");
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div>
      <Label className="text-white/65">{label}</Label>
      <div className="mt-2 flex items-start gap-3">
        <div className={cn("grid shrink-0 place-items-center overflow-hidden rounded-xl border border-dashed border-white/15 bg-white/[0.03]", aspect === "square" ? "h-20 w-20" : "h-20 w-40")}>
          {value ? <img src={value} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="h-5 w-5 text-white/25" />}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={event => void pick(event.target.files?.[0])} />
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" disabled={isUploading} onClick={() => inputRef.current?.click()} className="border-white/10 bg-transparent text-white/70 hover:bg-white/[0.06]">{isUploading ? "Uploading…" : value ? "Replace image" : "Upload image"}</Button>
            {value && <Button type="button" size="sm" variant="ghost" onClick={() => onChange("")} className="text-white/70 hover:text-red-200"><Trash2 className="mr-1 h-3.5 w-3.5" />Remove</Button>}
          </div>
          <Input value={value} onChange={event => onChange(event.target.value)} placeholder="https://…" className="border-white/10 bg-white/[0.04] text-xs text-white placeholder:text-white/65" />
          {hint && !error && !localError && <p className="text-xs text-white/65">{hint}</p>}
          {(error || localError) && <p className="text-xs text-red-300">{localError ?? error}</p>}
        </div>
      </div>
    </div>
  );
}

/** Simple overlay modal matching the existing dashboard dialogs. */
export function OverlayCard({ open, onClose, eyebrow, title, children, wide }: { open: boolean; onClose: () => void; eyebrow: string; title: ReactNode; children: ReactNode; wide?: boolean }) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/70 p-5 backdrop-blur-sm" onClick={onClose}>
      <div className={cn("my-6 w-full rounded-3xl border border-white/10 bg-arena-panel p-6 text-white shadow-2xl", wide ? "max-w-2xl" : "max-w-lg")} onClick={event => event.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold text-brand-300">{eyebrow}</p>
            <h2 id={titleId} className="mt-2 font-display text-2xl font-semibold">{title}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-white/70 transition-colors hover:bg-white/[0.08] hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-5">{children}</div>
      </div>
    </div>
  );
}

export function formatDate(value: Date | string | null | undefined, options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" }) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString([], options);
}

export const compactNumber = (value: number | null | undefined) => Intl.NumberFormat("en", { notation: "compact" }).format(value ?? 0);
