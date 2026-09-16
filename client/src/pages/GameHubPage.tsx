import { Link, useLocation, useParams } from "wouter";
import { ArrowUpRight, Clapperboard, Gamepad2, Shield, Swords, Trophy, Users } from "lucide-react";
import { FORMAT_LABELS } from "@shared/arena";
import type { HeroStatCard } from "@shared/games";
import PublicLayout from "@/components/site/PublicLayout";
import { EmptyState, ErrorNotice, SectionTitle, SkeletonBlock, Stat } from "@/components/site/Primitives";
import GameHeaderBanner, { gameAccent } from "@/components/GameHeaderBanner";
import { GameThumb } from "@/components/GameThumb";
import { ClanTagBadge } from "@/components/ClanTagBadge";
import { TournamentCard } from "@/components/cards/TournamentCard";
import { TeamAvatar, TeamCard } from "@/components/cards/TeamCard";
import { ClanCard } from "@/components/cards/ClanCard";
import { MatchCard } from "@/components/cards/MatchCard";
import { MediaVideoCard } from "@/components/cards/MediaVideoCard";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";

const TIER_TONE: Record<HeroStatCard["tier"], string> = {
  S: "border-lime-300/50 bg-lime-300/15 text-lime-200",
  A: "border-sky-300/40 bg-sky-300/10 text-sky-200",
  B: "border-white/15 bg-white/[0.05] text-white/60",
};

function Meter({ label, value, accent }: { label: string; value: number; accent: string }) {
  return (
    <div>
      <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-white/45"><span>{label} rate</span><span className="text-white/80">{value.toFixed(1)}%</span></div>
      <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/[0.06]"><div className="h-full rounded-full" style={{ width: `${Math.min(100, value)}%`, background: accent }} /></div>
    </div>
  );
}

function HeroStat({ card, accent }: { card: HeroStatCard; accent: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-display text-lg font-semibold tracking-[-0.03em] text-white">{card.name}</p>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/40">{card.role}</p>
        </div>
        <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-lg border font-mono text-xs font-bold", TIER_TONE[card.tier])}>{card.tier}</span>
      </div>
      <div className="mt-4 space-y-2">
        <Meter label="Pick" value={card.pickRate} accent={accent} />
        {card.winRate > 0 && <Meter label="Win" value={card.winRate} accent={accent} />}
        {card.banRate > 0 && <Meter label="Ban" value={card.banRate} accent="#ffab78" />}
      </div>
    </div>
  );
}

function HubSkeleton() {
  return (
    <div className="page-shell py-10">
      <SkeletonBlock className="h-8 w-48" />
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <SkeletonBlock key={index} className="h-24" />)}</div>
      <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 3 }, (_, index) => <SkeletonBlock key={index} className="aspect-[4/3]" />)}</div>
    </div>
  );
}

/** `/games/:slug` — per-title hub backed by `games.hub({ slug })`. */
export default function GameHubPage() {
  const params = useParams<{ slug?: string }>();
  const slug = params.slug ?? "";
  const [, navigate] = useLocation();
  const hub = trpc.games.hub.useQuery({ slug }, { enabled: slug.length > 0, retry: false });

  if (!slug || hub.error?.data?.code === "NOT_FOUND") {
    return (
      <PublicLayout>
        <div className="page-shell py-20">
          <EmptyState
            icon={Gamepad2}
            title="That title is not on the circuit"
            description={slug ? `"${slug}" is not part of the Meno Arena game catalog.` : "Pick a game from the catalog."}
            action={<Button asChild className="bg-lime-300 text-black hover:bg-lime-200"><Link href="/games">Browse games</Link></Button>}
          />
        </div>
      </PublicLayout>
    );
  }

  if (hub.isLoading) return <PublicLayout><HubSkeleton /></PublicLayout>;
  if (hub.error || !hub.data) return <PublicLayout><div className="page-shell py-16"><ErrorNotice message={hub.error?.message ?? "The game hub could not be loaded."} /></div></PublicLayout>;

  const { game, stats, upcomingTournaments, topTeams, topClans, leaderboard, recentMatches, media } = hub.data;
  const accent = gameAccent(game.slug);
  const matches = recentMatches.map(match => ({ ...match, game: game.name, tournament: { ...match.tournament, game: game.name } }));
  const formats = Array.from(new Set(upcomingTournaments.map(tournament => FORMAT_LABELS[tournament.format])));

  return (
    <PublicLayout>
      <GameHeaderBanner game={game.slug} variant="hero">
        <div className="page-shell flex h-full flex-col justify-end pb-10 md:pb-14">
          <nav className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/45"><Link href="/games" className="hover:text-white">Games</Link> <span className="mx-2">/</span> <span style={{ color: accent }}>{game.shortName}</span></nav>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-semibold leading-[0.95] tracking-[-0.06em] text-white md:text-6xl">{game.name}</h1>
          <p className="mt-3 max-w-xl text-sm leading-7 text-white/65 md:text-base">{game.tagline}</p>
          <div className="mt-5 flex flex-wrap gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-white/60">
            {[game.publisher, game.genre, game.platform, `${game.teamSize}v${game.teamSize}`].map(chip => <span key={chip} className="rounded-full border border-white/15 bg-black/40 px-3 py-1 backdrop-blur">{chip}</span>)}
          </div>
        </div>
      </GameHeaderBanner>

      <div className="page-shell pb-20">
        <div className="-mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Tournaments" value={stats.tournamentCount} hint="Published on the circuit" className="bg-[#0d1110]" />
          <Stat label="Live now" value={stats.liveCount} hint={stats.liveCount ? "Brackets in progress" : "Nothing live right now"} className="bg-[#0d1110]" />
          <Stat label="Rosters" value={stats.teamCount} hint="Teams registered for this title" className="bg-[#0d1110]" />
          <Stat label="Organisations" value={stats.clanCount} hint="Clans fielding a roster" className="bg-[#0d1110]" />
        </div>

        <p className="mt-10 max-w-2xl text-sm leading-7 text-white/55">{game.description}</p>

        <section className="mt-14">
          <SectionTitle eyebrow="Meta snapshot" title="Hero stat cards" action={<span className="hidden font-mono text-[10px] uppercase tracking-[0.16em] text-white/35 sm:block">Editorial sample · refreshed per patch</span>} />
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {game.heroCards.map(card => <HeroStat key={card.name} card={card} accent={accent} />)}
          </div>
        </section>

        <section className="mt-16">
          <SectionTitle eyebrow="Compete" title="Open tournaments" action={<Link href={`/tournaments?game=${game.slug}`} className="text-link inline-flex items-center gap-2 text-sm text-white/80">All {game.shortName} tournaments <ArrowUpRight size={15} /></Link>} />
          <div className="mt-6">
            {upcomingTournaments.length ? (
              <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{upcomingTournaments.map(tournament => <TournamentCard key={tournament.id} tournament={tournament} />)}</div>
            ) : (
              <EmptyState icon={Trophy} title="No open tournaments" description={`Nothing is taking registrations for ${game.shortName} right now.`} action={<Button asChild variant="outline" className="border-white/15 text-white hover:bg-white/10"><Link href="/tournaments">See every tournament</Link></Button>} />
            )}
          </div>
        </section>

        <div className="mt-16 grid gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
          <section className="min-w-0">
            <SectionTitle eyebrow="Standings" title="Leaderboard" />
            <div className="mt-6 overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03]">
              {leaderboard.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] text-sm">
                    <thead className="font-mono text-[9px] uppercase tracking-[0.18em] text-white/40">
                      <tr className="border-b border-white/10 text-left"><th className="px-5 py-3">#</th><th className="px-3 py-3">Team</th><th className="px-3 py-3 text-right">W</th><th className="px-3 py-3 text-right">L</th><th className="px-3 py-3 text-right">Played</th><th className="px-5 py-3 text-right">Win rate</th></tr>
                    </thead>
                    <tbody>
                      {leaderboard.map(row => (
                        <tr key={row.id} className="border-b border-white/[0.06] transition-colors last:border-0 hover:bg-white/[0.03]">
                          <td className="px-5 py-3 font-mono text-xs text-white/40">{String(row.rank).padStart(2, "0")}</td>
                          <td className="px-3 py-3"><Link href={`/teams/${row.id}`} className="inline-flex items-center gap-3 hover:text-lime-300"><TeamAvatar team={row} size="sm" /><span className="font-semibold text-white">{row.name}</span><ClanTagBadge clan={row.clan} link={false} /></Link></td>
                          <td className="px-3 py-3 text-right font-mono text-white">{row.wins}</td>
                          <td className="px-3 py-3 text-right font-mono text-white/60">{row.losses}</td>
                          <td className="px-3 py-3 text-right font-mono text-white/60">{row.played}</td>
                          <td className="px-5 py-3 text-right font-mono font-bold" style={{ color: row.rank <= 3 ? accent : undefined }}>{row.winRate.toFixed(1)}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState icon={Users} title="No results yet" description="The leaderboard fills in once teams have played matches on this title." className="border-0 bg-transparent" />
              )}
            </div>
          </section>

          <section className="min-w-0">
            <SectionTitle eyebrow="Results" title="Recent matches" />
            <div className="mt-6 space-y-3">
              {matches.length ? matches.map(match => <MatchCard key={match.id} match={match} compact />) : <EmptyState icon={Swords} title="No completed matches" description="Results land here as brackets resolve." />}
            </div>
          </section>
        </div>

        <section className="mt-16">
          <SectionTitle eyebrow="Rosters" title="Top teams" action={<Link href={`/teams?game=${game.slug}`} className="text-link inline-flex items-center gap-2 text-sm text-white/80">Team directory <ArrowUpRight size={15} /></Link>} />
          <div className="mt-6">
            {topTeams.length ? (
              <div className="grid gap-4 md:grid-cols-2">{topTeams.map(team => <TeamCard key={team.id} team={team} href={`/teams/${team.id}`} />)}</div>
            ) : (
              <EmptyState icon={Users} title="No teams yet" description={`Be the first roster on ${game.shortName}.`} action={<Button asChild className="bg-lime-300 text-black hover:bg-lime-200"><Link href="/dashboard/team">Create a team</Link></Button>} />
            )}
          </div>
        </section>

        <section className="mt-16">
          <SectionTitle eyebrow="Organisations" title="Top clans" action={<Link href={`/clans?game=${game.slug}`} className="text-link inline-flex items-center gap-2 text-sm text-white/80">Clan directory <ArrowUpRight size={15} /></Link>} />
          <div className="mt-6">
            {topClans.length ? (
              <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{topClans.map((clan, index) => <ClanCard key={clan.id} clan={{ ...clan, games: [game.name] }} rank={index + 1} index={index} />)}</div>
            ) : (
              <EmptyState icon={Shield} title="No organisations yet" description="Clans appear here once they field a roster on this title." action={<Link href="/clans" className="text-link text-sm text-white/80">Open the clan directory</Link>} />
            )}
          </div>
        </section>

        <section className="mt-16">
          <SectionTitle eyebrow="Clips" title="From the room" action={<Link href={`/media?game=${game.slug}`} className="text-link inline-flex items-center gap-2 text-sm text-white/80">All {game.shortName} media <ArrowUpRight size={15} /></Link>} />
          <div className="mt-6">
            {media.length ? (
              <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
                {media.map(item => <MediaVideoCard key={item.id} media={item} onOpen={() => navigate(`/media?item=${item.id}`)} onLike={() => navigate(`/media?item=${item.id}`)} />)}
              </div>
            ) : (
              <EmptyState icon={Clapperboard} title="No clips yet" description="Highlights, shorts, and reels tagged with this game show up here." action={<Button asChild variant="outline" className="border-white/15 text-white hover:bg-white/10"><Link href="/media">Open the media hub</Link></Button>} />
            )}
          </div>
        </section>

        <p className="mt-12 flex flex-wrap items-center gap-2 font-mono text-[9px] uppercase tracking-[0.16em] text-white/30">
          <GameThumb game={game.slug} /> Formats in play: {formats.length ? formats.join(" · ") : "see the tournament directory"}
        </p>
      </div>
    </PublicLayout>
  );
}
