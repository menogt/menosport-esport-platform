import { useMemo, useState, type FormEvent } from "react";
import { Link } from "wouter";
import { ArrowUpRight, Bot, ExternalLink, Link2Off, Play, Radio, Tv, Users } from "lucide-react";
import { toast } from "sonner";
import { INTEGRATION_PROVIDERS, formatCents } from "@shared/arena";
import PublicLayout from "@/components/site/PublicLayout";
import { EmptyState, ErrorNotice, PageHeading, Panel, SectionTitle, SkeletonBlock, Stat } from "@/components/site/Primitives";
import { GameThumb } from "@/components/GameThumb";
import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";

type Provider = (typeof INTEGRATION_PROVIDERS)[number];
type Scope = { clanId?: number; tournamentId?: number };

const PROVIDER_COPY: Record<Provider, { label: string; detail: string; tone: string }> = {
  discord: { label: "Discord", detail: "Role sync for clan and team members plus announcement webhooks. OAuth bot install is not wired yet; connections are recorded as pending.", tone: "bg-[#5865f2]/15 text-[#93a0ff]" },
  twitch: { label: "Twitch", detail: "Channel link for the broadcast schedule. EventSub go-live alerts are not wired yet; connections are recorded as pending.", tone: "bg-fuchsia-400/10 text-fuchsia-300" },
};

const fieldClass = "border-white/10 bg-black/30 text-white placeholder:text-white/30";
const selectClass = "h-9 w-full rounded-md border border-white/10 bg-black/30 px-3 text-sm text-white outline-none focus-visible:border-lime-300/60";
const compact = (value: number) => Intl.NumberFormat("en", { notation: "compact" }).format(value);

function parseRoleMapping(text: string): Record<string, string> | undefined {
  const entries = text.split(/\n+/).map(line => line.split("=").map(part => part.trim())).filter(([key, value]) => key && value) as Array<[string, string]>;
  return entries.length ? Object.fromEntries(entries.map(([key, value]) => [key.slice(0, 60), value.slice(0, 60)])) : undefined;
}

function ProviderMark({ provider, className }: { provider: Provider; className?: string }) {
  return <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-full", PROVIDER_COPY[provider].tone, className)}>{provider === "discord" ? <Bot className="h-4 w-4" /> : <Tv className="h-4 w-4" />}</span>;
}

function ConnectPanel() {
  const utils = trpc.useUtils();
  const clans = trpc.clans.mine.useQuery();
  const tournaments = trpc.tournaments.mine.useQuery();
  const [provider, setProvider] = useState<Provider>("discord");
  const [scopeKey, setScopeKey] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [externalId, setExternalId] = useState("");
  const [webhookUrl, setWebhookUrl] = useState("");
  const [roleMapping, setRoleMapping] = useState("");

  const ownedClans = useMemo(() => (clans.data ?? []).filter(clan => clan.myRole === "owner"), [clans.data]);
  const organized = tournaments.data?.organized ?? [];
  const scope = useMemo<Scope | null>(() => {
    const [kind, id] = scopeKey.split(":");
    if (!kind || !id) return null;
    return kind === "clan" ? { clanId: Number(id) } : { tournamentId: Number(id) };
  }, [scopeKey]);

  const preview = trpc.community.rolePreview.useQuery(scope ?? {}, { enabled: Boolean(scope), retry: false });
  const connect = trpc.community.connect.useMutation({
    onSuccess: integration => {
      toast.success(`${PROVIDER_COPY[integration.provider].label} connection recorded for ${integration.targetName} (${integration.status}).`);
      setDisplayName(""); setExternalId(""); setWebhookUrl(""); setRoleMapping("");
      void utils.community.hub.invalidate();
    },
    onError: error => toast.error(error.message),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!scope) { toast.error("Choose the clan or tournament to connect."); return; }
    if (displayName.trim().length < 2) { toast.error("Give the connection a display name."); return; }
    connect.mutate({ provider, ...scope, displayName: displayName.trim(), externalId: externalId.trim() || undefined, webhookUrl: webhookUrl.trim() || undefined, roleMapping: provider === "discord" ? parseRoleMapping(roleMapping) : undefined });
  };

  const scopesLoading = clans.isLoading || tournaments.isLoading;
  const noScopes = !scopesLoading && !ownedClans.length && !organized.length;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Panel eyebrow="Connection preview" title="Record a connection" className="bg-[#0d110d]">
        <p className="mb-5 text-xs leading-5 text-white/45">Discord and Twitch OAuth are placeholders server-side: this form stores the connection as <span className="font-mono text-white/70">pending</span> against a clan you own or a tournament you organise. No external call is made.</p>
        {noScopes ? (
          <EmptyState icon={Users} title="Nothing to connect yet" description="Integrations attach to a clan you own or a tournament you organise." action={<div className="flex gap-2"><Button asChild size="sm" variant="outline" className="border-white/15 text-white hover:bg-white/10"><Link href="/dashboard/clan">Create a clan</Link></Button><Button asChild size="sm" variant="outline" className="border-white/15 text-white hover:bg-white/10"><Link href="/tournaments/create">Host a tournament</Link></Button></div>} className="py-8" />
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <div className="flex gap-2" role="radiogroup" aria-label="Provider">
              {INTEGRATION_PROVIDERS.map(value => <button key={value} type="button" role="radio" aria-checked={provider === value} onClick={() => setProvider(value)} className={cn("inline-flex flex-1 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm transition-colors", provider === value ? "border-lime-300/60 bg-lime-300/10 text-lime-200" : "border-white/10 text-white/60 hover:border-white/30 hover:text-white")}><ProviderMark provider={value} className="h-6 w-6 [&_svg]:h-3 [&_svg]:w-3" />{PROVIDER_COPY[value].label}</button>)}
            </div>
            <div className="space-y-1.5"><Label htmlFor="scope" className="text-white/70">Attach to</Label>
              <select id="scope" value={scopeKey} onChange={event => setScopeKey(event.target.value)} className={selectClass} disabled={scopesLoading}>
                <option value="">{scopesLoading ? "Loading…" : "Choose a clan or tournament"}</option>
                {ownedClans.length ? <optgroup label="Clans you own">{ownedClans.map(clan => <option key={`clan:${clan.id}`} value={`clan:${clan.id}`}>{clan.tag} · {clan.name}</option>)}</optgroup> : null}
                {organized.length ? <optgroup label="Tournaments you organise">{organized.map(tournament => <option key={`tournament:${tournament.id}`} value={`tournament:${tournament.id}`}>{tournament.name}</option>)}</optgroup> : null}
              </select>
            </div>
            <div className="space-y-1.5"><Label htmlFor="display-name" className="text-white/70">Display name</Label><Input id="display-name" value={displayName} onChange={event => setDisplayName(event.target.value)} maxLength={80} placeholder={provider === "discord" ? "Astra Forge HQ" : "menoarena_live"} className={fieldClass} required /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5"><Label htmlFor="external-id" className="text-white/70">{provider === "discord" ? "Guild ID" : "Channel login"} (optional)</Label><Input id="external-id" value={externalId} onChange={event => setExternalId(event.target.value)} maxLength={120} className={fieldClass} /></div>
              <div className="space-y-1.5"><Label htmlFor="webhook" className="text-white/70">Webhook URL (optional)</Label><Input id="webhook" type="url" value={webhookUrl} onChange={event => setWebhookUrl(event.target.value)} maxLength={500} placeholder="https://…" className={fieldClass} /></div>
            </div>
            {provider === "discord" && <div className="space-y-1.5"><Label htmlFor="role-mapping" className="text-white/70">Role mapping (one per line, <span className="font-mono">arena_role=Discord role</span>)</Label><Textarea id="role-mapping" value={roleMapping} onChange={event => setRoleMapping(event.target.value)} rows={3} placeholder={"owner=Clan Owner\ncaptain=Captain\nplayer=Player"} className={cn(fieldClass, "font-mono text-xs")} /></div>}
            <Button type="submit" disabled={connect.isPending || !scope} className="w-full bg-lime-300 text-black hover:bg-lime-200 disabled:bg-white/10 disabled:text-white/35">{connect.isPending ? "Recording…" : `Record ${PROVIDER_COPY[provider].label} connection`}</Button>
          </form>
        )}
      </Panel>

      <Panel eyebrow="Role preview" title="What a Discord sync would apply">
        {!scope ? (
          <p className="text-sm text-white/45">Pick a clan or tournament to preview the members and roles a sync would push. Computed from the arena database — no provider call.</p>
        ) : preview.isLoading ? <SkeletonBlock className="h-32" /> : preview.error ? <ErrorNotice message={preview.error.message} /> : !preview.data?.length ? (
          <p className="text-sm text-white/45">No members found for this scope yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[360px] text-sm">
              <thead className="font-mono text-[9px] uppercase tracking-[0.18em] text-white/40"><tr className="border-b border-white/10 text-left"><th className="py-2 pr-3">Member</th><th className="py-2 pr-3">Handle</th><th className="py-2">Role</th></tr></thead>
              <tbody>{preview.data.map(entry => <tr key={`${entry.userId}-${entry.role}`} className="border-b border-white/[0.06] last:border-0"><td className="py-2 pr-3 text-white">{entry.userName}</td><td className="py-2 pr-3 font-mono text-xs text-white/50">{entry.handle ? `@${entry.handle}` : "—"}</td><td className="py-2"><span className="rounded-md border border-white/15 bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-white/70">{entry.role}</span></td></tr>)}</tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}

/** `/arena` — community layer: platform counts, integration connections, and the broadcast schedule from `community.hub()`. */
export default function CommunityPage() {
  const { isAuthenticated, loading } = useAuth();
  const utils = trpc.useUtils();
  const hub = trpc.community.hub.useQuery();
  const platform = trpc.analytics.platform.useQuery();
  const disconnect = trpc.community.disconnect.useMutation({
    onSuccess: () => { toast.success("Connection removed."); void utils.community.hub.invalidate(); },
    onError: error => toast.error(error.message),
  });

  const integrations = hub.data?.integrations ?? [];
  const schedule = hub.data?.streamSchedule ?? [];
  const live = schedule.filter(slot => slot.status === "live");

  return (
    <PublicLayout>
      <div className="page-shell py-12 md:py-16">
        <PageHeading eyebrow="Community signal" title="Bring the room with you." description="Discord roles, broadcast moments, and tournament calls as one community layer. Provider OAuth is not connected yet, so everything here is a connection preview backed by the arena database." action={{ label: "Partner placements", href: "/sponsors" }} />

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {platform.isLoading ? Array.from({ length: 4 }, (_, index) => <SkeletonBlock key={index} className="h-24" />) : platform.error ? <ErrorNotice message={platform.error.message} className="sm:col-span-2 lg:col-span-4" /> : platform.data ? (
            <>
              <Stat label="Players" value={compact(platform.data.players)} hint={`${compact(platform.data.teams)} teams · ${compact(platform.data.clans)} clans`} />
              <Stat label="Tournaments" value={compact(platform.data.tournaments)} hint={`${platform.data.liveMatches} match${platform.data.liveMatches === 1 ? "" : "es"} live`} />
              <Stat label="Prize pools" value={formatCents(platform.data.prizePoolCents)} hint="Across every published event" />
              <Stat label="Clips" value={compact(platform.data.mediaClips)} hint={<Link href="/media" className="hover:text-lime-300">Open the media hub</Link>} />
            </>
          ) : null}
        </div>

        <div className="mt-14 grid gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(21rem,0.85fr)]">
          <section className="min-w-0">
            <SectionTitle eyebrow="Integration console" title="Connection preview" action={<span className="hidden font-mono text-[10px] uppercase tracking-[0.16em] text-white/35 sm:block">Provider-safe · nothing leaves the arena</span>} />
            <div className="mt-6 space-y-3">
              {hub.isLoading ? Array.from({ length: 3 }, (_, index) => <SkeletonBlock key={index} className="h-24" />) : hub.error ? <ErrorNotice message={hub.error.message} /> : !integrations.length ? (
                <EmptyState icon={Bot} title="No connections recorded" description="Clan owners and organisers can record Discord and Twitch connections below." />
              ) : integrations.map(integration => {
                const roleMapping = (integration as { roleMapping?: Record<string, string> }).roleMapping ?? {};
                const targetHref = integration.scope === "clan" && integration.clanId ? `/clans/${integration.clanId}` : integration.tournamentId ? `/tournaments/${integration.tournamentId}` : null;
                return (
                  <article key={integration.id} className="grid gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4 md:grid-cols-[auto_1fr_auto] md:items-center">
                    <ProviderMark provider={integration.provider} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-white">{integration.displayName ?? PROVIDER_COPY[integration.provider].label}</h3>
                        <StatusPill status={integration.status} />
                      </div>
                      <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-white/40">
                        {PROVIDER_COPY[integration.provider].label} · {integration.scope} · {targetHref ? <Link href={targetHref} className="text-white/70 hover:text-lime-300">{integration.targetName}</Link> : integration.targetName}
                        {integration.webhookUrl ? ` · webhook ${integration.webhookUrl}` : ""}
                      </p>
                      {Object.keys(roleMapping).length ? <p className="mt-1 truncate font-mono text-[10px] text-white/35">{Object.entries(roleMapping).map(([key, value]) => `${key}→${value}`).join(" · ")}</p> : null}
                    </div>
                    {!loading && isAuthenticated ? (
                      <Button type="button" variant="outline" size="sm" disabled={disconnect.isPending} onClick={() => { if (window.confirm(`Remove the ${PROVIDER_COPY[integration.provider].label} connection for ${integration.targetName}?`)) disconnect.mutate({ integrationId: integration.id }); }} className="border-white/15 bg-transparent text-white hover:bg-red-400/10 hover:text-red-200"><Link2Off className="h-3.5 w-3.5" /> Disconnect</Button>
                    ) : null}
                  </article>
                );
              })}
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {INTEGRATION_PROVIDERS.map(provider => <div key={provider} className="flex gap-3 rounded-2xl border border-dashed border-white/10 p-4"><ProviderMark provider={provider} /><div><p className="text-sm font-semibold text-white">{PROVIDER_COPY[provider].label}</p><p className="mt-1 text-xs leading-5 text-white/45">{PROVIDER_COPY[provider].detail}</p></div></div>)}
            </div>
          </section>

          <aside className="min-w-0 rounded-3xl bg-[#0d110d] p-6 md:p-7">
            <div className="flex items-center justify-between">
              <div><p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">Broadcast relay</p><h2 className="mt-2 font-display text-2xl tracking-[-0.04em] text-white">On air / next up</h2></div>
              <Radio className={cn("h-6 w-6", live.length ? "animate-pulse text-red-300" : "text-white/30")} />
            </div>
            <div className="mt-6">
              {hub.isLoading ? <SkeletonBlock className="h-40" /> : !schedule.length ? (
                <EmptyState icon={Tv} title="No streams scheduled" description="Matches with a stream URL show up here." action={<Link href="/tournaments" className="text-link text-sm text-white/80">Browse tournaments</Link>} />
              ) : schedule.map(slot => {
                const when = slot.startsAt ? new Date(slot.startsAt) : null;
                return (
                  <div key={slot.id} className="flex gap-4 border-t border-white/10 py-4 first:border-0">
                    <div className="w-16 shrink-0 font-mono text-[10px] leading-5 text-white/40">{when ? <>{when.toLocaleDateString([], { month: "short", day: "numeric" })}<br />{when.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</> : "TBA"}</div>
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2"><GameThumb game={slot.game} /><StatusPill status={slot.status} label={slot.status === "live" ? "Live" : slot.slot === "up-next" ? "Up next" : "Scheduled"} /></p>
                      <p className="mt-2 text-sm font-semibold text-white">{slot.matchId ? <Link href={`/matches/${slot.matchId}`} className="hover:text-lime-300">{slot.match}</Link> : slot.match}</p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 font-mono text-[10px] uppercase tracking-[0.14em] text-white/40">
                        {slot.tournamentId && slot.tournamentName ? <Link href={`/tournaments/${slot.tournamentId}`} className="hover:text-lime-300">{slot.tournamentName}</Link> : null}
                        {slot.streamUrl ? <a href={slot.streamUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-white/70 hover:text-lime-300"><Play className="h-3 w-3" fill="currentColor" /> /{slot.channel} <ExternalLink className="h-3 w-3" /></a> : `/${slot.channel}`}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
            {live[0]?.streamUrl && <Button asChild className="mt-4 w-full bg-lime-300 text-black hover:bg-lime-200"><a href={live[0].streamUrl} target="_blank" rel="noopener noreferrer"><Tv className="h-4 w-4" /> Watch /{live[0].channel} on Twitch <ArrowUpRight className="h-4 w-4" /></a></Button>}
          </aside>
        </div>

        <section className="mt-16">
          <SectionTitle eyebrow="Manage" title="Connect your community" />
          <div className="mt-6">
            {loading ? <SkeletonBlock className="h-48" /> : isAuthenticated ? <ConnectPanel /> : (
              <EmptyState icon={Bot} title="Sign in to record a connection" description="Clan owners and tournament organisers can attach Discord and Twitch connections and preview the role sync." action={<Button asChild className="bg-lime-300 text-black hover:bg-lime-200"><Link href="/login">Sign in</Link></Button>} />
            )}
          </div>
        </section>
      </div>
    </PublicLayout>
  );
}
