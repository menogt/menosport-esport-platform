import { Eye, Heart, Play, Share2 } from "lucide-react";
import { toast } from "sonner";
import type { MediaKind } from "@shared/arena";
import { GameField } from "@/components/arena/GameField";
import { gameStyle } from "@/lib/gameTheme";
import { cn } from "@/lib/utils";

export type MediaCardView = {
  id: number;
  title: string;
  description?: string | null;
  kind: MediaKind;
  game?: string | null;
  tags?: string[];
  views: number;
  likes: number;
  durationSeconds?: number | null;
  assetUrl?: string | null;
  thumbnailUrl?: string | null;
  uploader?: { name?: string | null; handle?: string | null } | null;
  clan?: { name?: string; tag: string } | null;
  liked?: boolean;
};

const KIND_LABEL: Record<MediaKind, string> = { short: "Short", reel: "Reel", highlight: "Highlight", meme: "Meme", reaction: "Reaction", promo: "Promo" };

function formatDuration(seconds?: number | null) {
  if (!seconds) return null;
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

const compact = (value: number) => Intl.NumberFormat("en", { notation: "compact" }).format(value);

/** Clip card: poster with a hover preview, then title, tags, views, likes and share. */
export function MediaVideoCard({ media, onOpen, onLike, className }: { media: MediaCardView; onOpen?: (media: MediaCardView) => void; onLike?: (media: MediaCardView) => void; className?: string }) {
  const isVideo = media.assetUrl && /\.(mp4|webm)(\?|$)/i.test(media.assetUrl);
  const share = async (event: React.MouseEvent) => {
    event.stopPropagation();
    const url = `${window.location.origin}/media?item=${media.id}`;
    try {
      if (navigator.share) await navigator.share({ title: media.title, url });
      else { await navigator.clipboard.writeText(url); toast.success("Link copied"); }
    } catch { /* user cancelled */ }
  };
  return (
    <article data-tilt="" className={cn("field-host group flex cursor-pointer flex-col overflow-hidden rounded-3xl bg-arena-panel transition-colors hover:bg-arena-lift", className)} onClick={() => onOpen?.(media)}>
      <div className="relative aspect-[4/5] overflow-hidden">
      {media.thumbnailUrl ? (
        <img src={media.thumbnailUrl} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <div className="absolute inset-0" style={{ ...gameStyle(media.game), background: "var(--game-field)" }}>
          <GameField game={media.game} className="absolute inset-0 h-full w-full" />
        </div>
      )}
      {isVideo && media.assetUrl && <video src={media.assetUrl} muted loop playsInline preload="none" className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100" onMouseEnter={event => void event.currentTarget.play().catch(() => undefined)} onMouseLeave={event => event.currentTarget.pause()} />}
      <div className="absolute left-3 top-3 flex items-center gap-2">
        <span className="rounded-md bg-arena-bg px-2 py-1 text-xs font-semibold text-white">{KIND_LABEL[media.kind]}</span>
        {media.durationSeconds ? <span className="rounded-md bg-arena-bg px-2 py-1 text-xs text-white">{formatDuration(media.durationSeconds)}</span> : null}
      </div>
      <span className="absolute bottom-3 left-3 grid h-11 w-11 place-items-center rounded-md bg-arena-bg text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100"><Play className="ml-0.5 h-5 w-5" fill="currentColor" /></span>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <button type="button" className="line-clamp-2 text-left font-display text-xl font-bold leading-tight text-white">{media.title}</button>
        <p className="mt-1 truncate text-sm text-white/70">{media.clan?.name ?? media.uploader?.handle ?? media.uploader?.name ?? "Meno Arena"}{media.game ? `, ${media.game}` : ""}</p>
        {media.tags?.length ? <div className="mt-2 flex flex-wrap gap-1">{media.tags.slice(0, 3).map(tag => <span key={tag} className="rounded-md bg-white/10 px-1.5 py-0.5 text-xs text-white/70">#{tag}</span>)}</div> : null}
        <div className="mt-auto flex items-center gap-3 pt-3 text-xs text-white/70">
          <span className="inline-flex items-center gap-1"><Eye className="h-3.5 w-3.5" />{compact(media.views)}</span>
          <button type="button" onClick={event => { event.stopPropagation(); onLike?.(media); }} className={cn("inline-flex items-center gap-1 transition-colors hover:text-brand-300", media.liked && "text-brand-300")}><Heart className="h-3.5 w-3.5" fill={media.liked ? "currentColor" : "none"} />{compact(media.likes)}</button>
          <button type="button" onClick={share} className="ml-auto inline-flex items-center gap-1 transition-colors hover:text-brand-300"><Share2 className="h-3.5 w-3.5" /> Share</button>
        </div>
      </div>
    </article>
  );
}
