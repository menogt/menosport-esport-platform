import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { Clapperboard, Clock3, Eye, Heart, Trash2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { MEDIA_KINDS, type MediaKind } from "@shared/arena";
import { GAMES, findGame } from "@shared/games";
import PublicLayout from "@/components/site/PublicLayout";
import { EmptyState, FilterChip, ErrorNotice, PageHeading, Panel, SectionTitle, SkeletonBlock } from "@/components/site/Primitives";
import { MediaVideoCard, type MediaCardView } from "@/components/cards/MediaVideoCard";
import { gameAccent } from "@/lib/gameTheme";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/_core/hooks/useAuth";
import { useUpload } from "@/hooks/useUpload";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { DealGrid } from "@/fx/DealGrid";
import { celebrate } from "@/fx/moments";
import { FX_COLORS } from "@/fx/motion";
import { fx } from "@/fx/particles";

type Sort = "latest" | "views" | "likes";

const KIND_LABEL: Record<MediaKind, string> = { short: "Shorts", reel: "Reels", highlight: "Highlights", meme: "Memes", reaction: "Reactions", promo: "Promos" };
const SORT_LABEL: Record<Sort, string> = { latest: "Latest", views: "Most viewed", likes: "Most liked" };
const compact = (value: number) => Intl.NumberFormat("en", { notation: "compact" }).format(value);
const formatDuration = (seconds?: number | null) => (seconds ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}` : null);
const isDemoPlaceholderUrl = (url?: string | null) => Boolean(url && /^https?:\/\/demo\.menoarena\.gg\//i.test(url));
const isVideoUrl = (url?: string | null) => Boolean(url && !isDemoPlaceholderUrl(url) && /\.(mp4|webm|mov)(\?|$)/i.test(url));

const fieldClass = "h-10 border-white/10 bg-arena-bg text-white placeholder:text-white/65";
const selectClass = "h-10 w-full rounded-md border border-white/10 bg-arena-bg px-3 text-sm text-white outline-none focus-visible:border-brand-300/60";

/** Reads a video file's duration client-side so uploads carry `durationSeconds` without a server probe. */
function probeDuration(file: File): Promise<number | null> {
  if (!file.type.startsWith("video/")) return Promise.resolve(null);
  return new Promise(resolve => {
    const video = document.createElement("video");
    const url = URL.createObjectURL(file);
    video.preload = "metadata";
    video.onloadedmetadata = () => { URL.revokeObjectURL(url); resolve(Number.isFinite(video.duration) ? Math.round(video.duration) : null); };
    video.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
    video.src = url;
  });
}

function MediaLightbox({ media, onClose, onTag }: { media: MediaCardView | null; onClose: () => void; onTag: (tag: string) => void }) {
  const { isAuthenticated } = useAuth();
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();
  const detail = trpc.media.byId.useQuery({ mediaId: media?.id ?? 0 }, { enabled: Boolean(media), retry: false });
  const [videoFailed, setVideoFailed] = useState(false);
  useEffect(() => { setVideoFailed(false); }, [media?.id]);
  const toggleLike = trpc.media.toggleLike.useMutation({
    onSuccess: (result, variables) => {
      if (result.liked) fx.fromPress({ colors: [FX_COLORS.red, FX_COLORS.text, FX_COLORS.amber] });
      utils.media.byId.setData({ mediaId: variables.mediaId }, current => (current ? { ...current, liked: result.liked, likes: result.likes } : current));
      void utils.media.list.invalidate();
      void utils.games.hub.invalidate();
    },
    onError: error => toast.error(error.message),
  });

  const item = detail.data ?? media;
  if (!media || !item) return null;
  const accent = gameAccent(item.game);
  const liked = detail.data?.liked ?? false;
  const like = () => {
    if (!isAuthenticated) { navigate("/login"); return; }
    toggleLike.mutate({ mediaId: media.id });
  };

  return (
    <Dialog open={Boolean(media)} onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent showCloseButton={false} className="max-h-[92vh] w-[min(96vw,1100px)] overflow-y-auto border-white/15 bg-arena-panel p-0 text-white sm:max-w-[1100px]">
        <div className="grid md:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
          <div className="relative aspect-[9/16] max-h-[80vh] bg-black md:aspect-auto md:min-h-[520px]">
            {isVideoUrl(item.assetUrl) && !videoFailed ? (
              <video src={item.assetUrl ?? undefined} controls autoPlay playsInline poster={item.thumbnailUrl ?? undefined} onError={() => setVideoFailed(true)} className="absolute inset-0 h-full w-full object-contain" />
            ) : (item.thumbnailUrl || (item.assetUrl && !isDemoPlaceholderUrl(item.assetUrl) && !videoFailed)) ? (
              <img src={item.thumbnailUrl ?? item.assetUrl ?? undefined} alt={item.title} className="absolute inset-0 h-full w-full object-contain" />
            ) : (
              <div className="absolute inset-0 grid place-items-center" style={{ background: `radial-gradient(120% 90% at 50% 110%, color-mix(in srgb, ${accent} 62%, #0a0d0c), color-mix(in srgb, ${accent} 10%, #0a0d0c) 72%)` }}>
                <div className="text-center">
                  <p className="font-display text-[96px] font-semibold text-white/25">{(item.clan?.tag ?? item.kind).slice(0, 3).toUpperCase()}</p>
                  <p className="text-sm font-medium text-white">Asset not attached in the demo dataset</p>
                </div>
              </div>
            )}
          </div>
          <div className="flex flex-col p-6 md:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs" style={{ color: accent }}>{KIND_LABEL[item.kind]} {item.game ? `· ${findGame(item.game)?.shortName ?? item.game}` : ""}</p>
                <DialogTitle className="mt-2 font-display text-2xl font-semibold leading-tight text-white md:text-3xl">{item.title}</DialogTitle>
              </div>
              <Button type="button" variant="outline" size="icon" onClick={onClose} className="shrink-0 border-white/15 bg-transparent text-white hover:bg-white/10" aria-label="Close"><X className="h-4 w-4" /></Button>
            </div>
            <DialogDescription className="mt-3 text-sm leading-6 text-white/65">{item.description ?? "No description."}</DialogDescription>
            <p className="mt-4 text-xs text-white/70">
              {item.clan?.name ? <>{item.clan.name}, </> : null}{item.uploader?.handle ?? item.uploader?.name ?? "Meno Arena"}
            </p>
            {item.tags?.length ? (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {item.tags.map(tag => <button key={tag} type="button" onClick={() => { onTag(tag); onClose(); }} className="rounded-md bg-white/10 px-2 py-1 text-xs text-white/70 transition-colors hover:bg-brand-300/15 hover:text-brand-300">#{tag}</button>)}
              </div>
            ) : null}
            <div className="mt-auto flex flex-wrap items-center gap-4 border-t border-white/10 pt-5 text-xs text-white/70">
              <span className="inline-flex items-center gap-1.5"><Eye className="h-4 w-4" />{compact(item.views)} views</span>
              {item.durationSeconds ? <span className="inline-flex items-center gap-1.5"><Clock3 className="h-4 w-4" />{formatDuration(item.durationSeconds)}</span> : null}
              <Button type="button" onClick={like} disabled={toggleLike.isPending} variant="outline" size="sm" className={cn("ml-auto border-white/15 bg-transparent text-white hover:bg-white/10", liked && "border-brand-300/60 text-brand-300")}>
                <Heart className="h-4 w-4" fill={liked ? "currentColor" : "none"} /> {compact(item.likes)} {isAuthenticated ? (liked ? "Liked" : "Like") : "Sign in to like"}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function UploadPanel() {
  const utils = trpc.useUtils();
  const asset = useUpload("media");
  const thumb = useUpload("media");
  const clans = trpc.clans.mine.useQuery();
  const create = trpc.media.create.useMutation({
    onSuccess: () => {
      celebrate({ tone: "win", title: "Clip published", detail: "It is in the media library now." });
      void utils.media.list.invalidate();
      void utils.media.mine.invalidate();
      void utils.analytics.platform.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [kind, setKind] = useState<MediaKind>("highlight");
  const [game, setGame] = useState("");
  const [tags, setTags] = useState("");
  const [clanId, setClanId] = useState("");
  const [duration, setDuration] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const thumbRef = useRef<HTMLInputElement>(null);
  const busy = asset.isUploading || thumb.isUploading || create.isPending;

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    const seconds = await probeDuration(file);
    if (seconds) setDuration(String(seconds));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) { toast.error("Choose a video or image to upload."); return; }
    if (title.trim().length < 2) { toast.error("Give the clip a title."); return; }
    try {
      const assetUrl = await asset.upload(file);
      const thumbFile = thumbRef.current?.files?.[0];
      const thumbnailUrl = thumbFile ? await thumb.upload(thumbFile) : undefined;
      await create.mutateAsync({
        title: title.trim(),
        description: description.trim() || undefined,
        assetUrl,
        thumbnailUrl,
        kind,
        game: game || undefined,
        tags: tags.split(/[,\s]+/).map(tag => tag.trim().replace(/^#/, "")).filter(Boolean).slice(0, 12),
        durationSeconds: duration ? Math.max(0, Math.round(Number(duration))) : undefined,
        clanId: clanId ? Number(clanId) : undefined,
      });
      setTitle(""); setDescription(""); setTags(""); setDuration(""); setClanId("");
      if (fileRef.current) fileRef.current.value = "";
      if (thumbRef.current) thumbRef.current.value = "";
    } catch (error) {
      if (error instanceof Error && !create.isError) toast.error(error.message);
    }
  };

  return (
    <Panel eyebrow="Upload" title="Publish a clip" className="bg-arena-panel">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="media-file" className="text-white/70">Video or image (max 25 MB)</Label><Input id="media-file" ref={fileRef} type="file" accept="video/mp4,video/webm,image/*" onChange={event => void onFile(event.target.files?.[0])} className={cn(fieldClass, "file:text-white/70")} required /></div>
          <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="media-title" className="text-white/70">Title</Label><Input id="media-title" value={title} onChange={event => setTitle(event.target.value)} maxLength={120} placeholder="1v4 clutch to close the map" className={fieldClass} required /></div>
          <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="media-description" className="text-white/70">Description</Label><Textarea id="media-description" value={description} onChange={event => setDescription(event.target.value)} maxLength={600} rows={2} placeholder="What happened, who did it." className={fieldClass} /></div>
          <div className="space-y-1.5"><Label htmlFor="media-kind" className="text-white/70">Kind</Label><select id="media-kind" value={kind} onChange={event => setKind(event.target.value as MediaKind)} className={selectClass}>{MEDIA_KINDS.map(value => <option key={value} value={value}>{KIND_LABEL[value]}</option>)}</select></div>
          <div className="space-y-1.5"><Label htmlFor="media-game" className="text-white/70">Game</Label><select id="media-game" value={game} onChange={event => setGame(event.target.value)} className={selectClass}><option value="">Not game specific</option>{GAMES.map(entry => <option key={entry.slug} value={entry.name}>{entry.name}</option>)}</select></div>
          <div className="space-y-1.5"><Label htmlFor="media-tags" className="text-white/70">Tags</Label><Input id="media-tags" value={tags} onChange={event => setTags(event.target.value)} placeholder="clutch, valorant" className={fieldClass} /></div>
          <div className="space-y-1.5"><Label htmlFor="media-duration" className="text-white/70">Duration (seconds)</Label><Input id="media-duration" type="number" min={0} max={86400} value={duration} onChange={event => setDuration(event.target.value)} placeholder="Auto-detected for video" className={fieldClass} /></div>
          <div className="space-y-1.5"><Label htmlFor="media-clan" className="text-white/70">Publish as clan</Label><select id="media-clan" value={clanId} onChange={event => setClanId(event.target.value)} className={selectClass}><option value="">Personal upload</option>{(clans.data ?? []).map(clan => <option key={clan.id} value={String(clan.id)}>{clan.tag}, {clan.name}</option>)}</select></div>
          <div className="space-y-1.5"><Label htmlFor="media-thumb" className="text-white/70">Thumbnail (optional)</Label><Input id="media-thumb" ref={thumbRef} type="file" accept="image/*" className={cn(fieldClass, "file:text-white/70")} /></div>
        </div>
        {(asset.error || thumb.error) && <ErrorNotice message={asset.error ?? thumb.error ?? "Upload failed"} />}
        <Button type="submit" disabled={busy} className="w-full bg-brand-300 text-ink hover:bg-brand-200 disabled:bg-white/10 disabled:text-white/65">
          <Upload className="h-4 w-4" /> {asset.isUploading ? "Uploading asset…" : thumb.isUploading ? "Uploading thumbnail…" : create.isPending ? "Publishing…" : "Publish clip"}
        </Button>
      </form>
    </Panel>
  );
}

function MyUploads({ onOpen }: { onOpen: (media: MediaCardView) => void }) {
  const utils = trpc.useUtils();
  const mine = trpc.media.mine.useQuery();
  const remove = trpc.media.remove.useMutation({
    onSuccess: () => { toast.success("Clip removed."); void utils.media.mine.invalidate(); void utils.media.list.invalidate(); },
    onError: error => toast.error(error.message),
  });
  return (
    <Panel eyebrow="Your library" title="My uploads">
      {mine.isLoading ? <SkeletonBlock className="h-24" /> : mine.error ? <ErrorNotice message={mine.error.message} /> : !mine.data?.length ? (
        <p className="text-sm text-white/70">Nothing published yet. Your clips appear here after upload.</p>
      ) : (
        <ul className="divide-y divide-white/10">
          {mine.data.map(item => (
            <li key={item.id} className="flex items-center gap-3 py-3">
              <button type="button" onClick={() => onOpen(item)} className="min-w-0 flex-1 text-left">
                <p className="truncate text-sm font-semibold text-white hover:text-brand-300">{item.title}</p>
                <p className="mt-0.5 text-xs text-white/70">{KIND_LABEL[item.kind]}, {compact(item.views)} views, {compact(item.likes)} likes{item.published ? "" : ", unpublished"}</p>
              </button>
              <Button type="button" variant="outline" size="icon-sm" disabled={remove.isPending} onClick={() => { if (window.confirm(`Remove "${item.title}"? This cannot be undone.`)) remove.mutate({ mediaId: item.id }); }} className="border-white/15 bg-transparent text-white/70 hover:bg-red-400/10 hover:text-red-200" aria-label={`Remove ${item.title}`}><Trash2 className="h-3.5 w-3.5" /></Button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/** `/media` — the clip hub: filterable grid from `media.list`, lightbox from `media.byId`, uploads for signed-in users. */
export default function MediaPage() {
  const search = useSearch();
  const [, navigate] = useLocation();
  const { isAuthenticated, loading } = useAuth();
  const initial = useMemo(() => new URLSearchParams(search), [search]);
  const [kind, setKind] = useState<MediaKind | "">(() => (MEDIA_KINDS as readonly string[]).includes(initial.get("kind") ?? "") ? (initial.get("kind") as MediaKind) : "");
  const [game, setGame] = useState(() => findGame(initial.get("game"))?.name ?? "");
  const [tag, setTag] = useState(() => initial.get("tag") ?? "");
  const [sort, setSort] = useState<Sort>(() => (["latest", "views", "likes"].includes(initial.get("sort") ?? "") ? (initial.get("sort") as Sort) : "latest"));
  const [activeMedia, setActiveMedia] = useState<MediaCardView | null>(null);

  const list = trpc.media.list.useQuery({ kind: kind || undefined, game: game || undefined, tag: tag.trim() || undefined, sort, limit: 60 });
  const deepLinkId = Number(initial.get("item"));
  const deepLink = trpc.media.byId.useQuery({ mediaId: deepLinkId }, { enabled: Number.isInteger(deepLinkId) && deepLinkId > 0, retry: false });

  useEffect(() => {
    if (deepLink.data && activeMedia?.id !== deepLink.data.id) setActiveMedia(deepLink.data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deepLink.data]);

  const close = () => {
    setActiveMedia(null);
    if (initial.has("item")) { initial.delete("item"); navigate(`/media${initial.toString() ? `?${initial}` : ""}`, { replace: true }); }
  };

  const items = list.data ?? [];

  return (
    <PublicLayout>
      <div className="page-shell py-12 md:py-16">
        <PageHeading
          title="Watch the room."
          description="Highlights, shorts, and reels from every title on the circuit. Uploaded by players and organisations, ranked by the community."
          action={isAuthenticated ? <a href="#upload" className="text-link inline-flex items-center gap-2 text-sm text-white/80">Upload a clip <Upload size={15} /></a> : { label: "Sign in to upload", href: "/login" }}
        />

        <div className="mt-8 flex flex-col gap-4 rounded-3xl bg-arena-panel p-4 md:p-5">
          <div className="flex flex-wrap gap-2" aria-label="Filter by kind">
            <FilterChip active={kind === ""} onClick={() => setKind("")}>All</FilterChip>
            {MEDIA_KINDS.map(value => <FilterChip key={value} active={kind === value} onClick={() => setKind(value)}>{KIND_LABEL[value]}</FilterChip>)}
          </div>
          <div className="flex flex-wrap items-center gap-2" aria-label="Filter by game">
            <FilterChip active={game === ""} onClick={() => setGame("")}>Every game</FilterChip>
            {GAMES.map(entry => <FilterChip key={entry.slug} active={game === entry.name} onClick={() => setGame(entry.name)}>{entry.shortName}</FilterChip>)}
          </div>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
            <div className="relative">
              <Input value={tag} onChange={event => setTag(event.target.value)} placeholder="Filter by tag, e.g. clutch" aria-label="Filter by tag" className={cn(fieldClass, "pr-9")} />
              {tag && <button type="button" onClick={() => setTag("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-white/70 hover:text-white" aria-label="Clear tag"><X className="h-4 w-4" /></button>}
            </div>
            <div className="flex gap-2" aria-label="Sort">
              {(Object.keys(SORT_LABEL) as Sort[]).map(value => <FilterChip key={value} active={sort === value} onClick={() => setSort(value)}>{SORT_LABEL[value]}</FilterChip>)}
            </div>
          </div>
        </div>

        <div className="mt-8">
          {list.isLoading ? (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">{Array.from({ length: 10 }, (_, index) => <SkeletonBlock key={index} className="aspect-[3/5]" />)}</div>
          ) : list.error ? (
            <ErrorNotice message={list.error.message} />
          ) : !items.length ? (
            <EmptyState icon={Clapperboard} title="No clips match these filters" description="Try another kind, game, or tag — or be the first to post one." action={<Button type="button" variant="outline" onClick={() => { setKind(""); setGame(""); setTag(""); }} className="border-white/15 text-white hover:bg-white/10">Reset filters</Button>} />
          ) : (
            <DealGrid className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
              {items.map(item => <MediaVideoCard key={item.id} media={item} onOpen={() => setActiveMedia(item)} onLike={() => (isAuthenticated ? setActiveMedia(item) : navigate("/login"))} />)}
            </DealGrid>
          )}
        </div>

        <section id="upload" className="mt-16 scroll-mt-24">
          <SectionTitle title={isAuthenticated ? "Your clips" : "Post your own clips"} />
          <div className="mt-6">
            {loading ? <SkeletonBlock className="h-40" /> : isAuthenticated ? (
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
                <UploadPanel />
                <MyUploads onOpen={item => setActiveMedia(item)} />
              </div>
            ) : (
              <EmptyState icon={Upload} title="Sign in to upload" description="Players and organisations can publish highlights, shorts, reels, memes, reactions, and promos up to 25 MB." action={<Button asChild className="bg-brand-300 text-ink hover:bg-brand-200"><Link href="/login">Sign in</Link></Button>} />
            )}
          </div>
        </section>
      </div>

      <MediaLightbox media={activeMedia} onClose={close} onTag={value => { setTag(value); setKind(""); }} />
    </PublicLayout>
  );
}
