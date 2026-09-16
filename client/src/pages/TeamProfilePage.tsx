import { Link, useParams } from "wouter";
import { ArrowLeft, Crown, Settings2, Shield, Trophy, Users } from "lucide-react";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "../../../server/routers";
import type { MatchStatus } from "@shared/arena";
import { FORMAT_LABELS, formatCents, ordinal, type TournamentFormat } from "@shared/arena";
import PublicLayout from "@/components/site/PublicLayout";
import { EmptyState, ErrorNotice, Panel, SkeletonBlock, Stat } from "@/components/site/Primitives";
import { TeamAvatar } from "@/components/cards/TeamCard";
import { MatchCard, type MatchCardView } from "@/components/cards/MatchCard";
import { ClanTagBadge } from "@/components/ClanTagBadge";
import { GameThumb } from "@/components/GameThumb";
import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { LineupLockBadge, PersonAvatar, RoleBadge, SocialLinksRow, formatDate } from "@/components/orgs/OrgShared";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";

type TeamProfile = inferRouterOutputs<AppRouter>["teams"]["byId"];
type TeamRecentMatch = {
  id: number; tournamentId: number; tournamentName: string | null; status: MatchStatus; scheduledAt: Date | string | null; completedAt: Date | string | null; streamUrl: string | null; isHome: boolean;
  opponent: { id: number; name: string; tag: string; logoUrl: string | null } | null; scoreFor: number; scoreAgainst: number; result: "win" | "loss" | "pending";
};

function toMatchCard(team: TeamProfile, match: TeamRecentMatch): MatchCardView {
  const self = { id: team.id, name: team.name, tag: team.tag, clan: team.clan ? { id: team.clan.id, tag: team.clan.tag, verified: team.clan.verified } : null };
  const opponent = match.opponent ? { id: match.opponent.id, name: match.opponent.name, tag: match.opponent.tag, clan: null } : null;
  const winnerTeamId = match.result === "win" ? team.id : match.result === "loss" ? (opponent?.id ?? null) : null;
  return {
    id: match.id,
    status: match.status,
    homeTeam: match.isHome ? self : opponent,
    awayTeam: match.isHome ? opponent : self,
    homeScore: match.isHome ? match.scoreFor : match.scoreAgainst,
    awayScore: match.isHome ? match.scoreAgainst : match.scoreFor,
    scheduledAt: match.scheduledAt,
    tournament: { id: match.tournamentId, name: match.tournamentName ?? "Tournament", game: team.game },
    game: team.game,
    streamUrl: match.streamUrl,
    winnerTeamId,
  };
}

export default function TeamProfilePage() {
  const params = useParams<{ id: string }>();
  const teamId = Number(params.id);
  const validId = Number.isInteger(teamId) && teamId > 0;
  const { isAuthenticated, loading: authLoading } = useAuth();
  const teamQuery = trpc.teams.byId.useQuery({ teamId }, { enabled: validId, retry: false });

  if (!validId || (teamQuery.error && teamQuery.error.data?.code === "NOT_FOUND")) {
    return (
      <PublicLayout>
        <div className="page-shell py-16">
          <EmptyState icon={Users} title="No team found." description="That team may have been removed, or the link is incomplete." action={<Button asChild className="bg-lime-300 text-black hover:bg-lime-200"><Link href="/teams">Back to the directory</Link></Button>} />
        </div>
      </PublicLayout>
    );
  }

  if (teamQuery.error) {
    return <PublicLayout><div className="page-shell py-16"><ErrorNotice message={teamQuery.error.message} /></div></PublicLayout>;
  }

  const team = teamQuery.data;
  if (!team) {
    return (
      <PublicLayout>
        <div className="page-shell py-12 md:py-16">
          <SkeletonBlock className="h-56" />
          <div className="mt-6 grid gap-3 md:grid-cols-4">{Array.from({ length: 4 }).map((_, index) => <SkeletonBlock key={index} className="h-24" />)}</div>
          <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.3fr]"><SkeletonBlock className="h-72" /><SkeletonBlock className="h-72" /></div>
        </div>
      </PublicLayout>
    );
  }

  const roster = team.roster ?? [];
  const recentMatches = (team.recentMatches ?? []) as unknown as TeamRecentMatch[];
  const history = team.tournamentHistory ?? [];
  const viewer = team.viewer;
  const captain = roster.find(member => member.userId === team.captainId) ?? roster.find(member => member.role === "captain") ?? null;
  const stats = team.stats;

  return (
    <PublicLayout>
      <section className="relative isolate overflow-hidden border-b border-white/10">
        {team.bannerUrl ? <img src={team.bannerUrl} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-35" /> : <div className="absolute inset-0 -z-10 bg-[linear-gradient(135deg,#142b2b_0%,#0f1719_52%,#252b16_100%)]" />}
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(11,13,14,0.2),rgba(11,13,14,0.95))]" />
        <div className="page-shell py-12 md:py-16">
          <Link href="/teams" className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-white/45 hover:text-lime-300"><ArrowLeft className="h-3.5 w-3.5" /> Team directory</Link>
          <div className="mt-8 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="flex items-end gap-5">
              <TeamAvatar team={team} size="lg" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <GameThumb game={team.game} />
                  <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/45">{team.tag} · {team.region ?? "Global"}</span>
                  <LineupLockBadge lockedAt={team.lineupLockedAt} />
                </div>
                <h1 className="mt-3 flex flex-wrap items-center gap-3 font-display text-4xl font-semibold tracking-[-0.06em] text-white md:text-5xl">
                  <span>{team.name}</span>
                  <ClanTagBadge clan={team.clan} className="text-[11px]" />
                </h1>
                {team.description && <p className="mt-3 max-w-xl text-sm leading-7 text-white/60">{team.description}</p>}
                <SocialLinksRow socials={team.socials} className="mt-4" />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {viewer?.canManage && <Button asChild className="bg-lime-300 text-black hover:bg-lime-200"><Link href="/dashboard/team"><Settings2 className="mr-2 h-4 w-4" />Manage team</Link></Button>}
              {viewer && !viewer.canManage && viewer.isMember && <Button asChild variant="outline" className="border-white/15 bg-transparent text-white hover:bg-white/10"><Link href="/dashboard/team">My team desk</Link></Button>}
              {!authLoading && !isAuthenticated && <Button asChild variant="outline" className="border-white/15 bg-transparent text-white hover:bg-white/10"><Link href="/login">Sign in to join or manage</Link></Button>}
              {team.clan && <Button asChild variant="outline" className="border-white/15 bg-transparent text-white hover:bg-white/10"><Link href={`/clans/${team.clan.id}`}><Shield className="mr-2 h-4 w-4" />{team.clan.name}</Link></Button>}
            </div>
          </div>
        </div>
      </section>

      <div className="page-shell py-10 md:py-14">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Stat label="Wins" value={stats.wins} />
          <Stat label="Losses" value={stats.losses} />
          <Stat label="Win rate" value={`${stats.winRate}%`} hint={`${stats.wins + stats.losses} matches played`} />
          <Stat label="Roster" value={roster.length || team.memberCount} hint={captain ? `Captain ${captain.handle ?? captain.name}` : "No captain set"} />
          <Stat label="Founded" value={formatDate(team.createdAt, { month: "short", year: "numeric" })} hint={team.clan ? `Part of ${team.clan.name}` : "Independent"} />
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.3fr]">
          <Panel eyebrow="Lineup" title={`${roster.length} on the roster`} action={<LineupLockBadge lockedAt={team.lineupLockedAt} />}>
            {roster.length ? (
              <ul className="divide-y divide-white/[0.06]">
                {roster.map(member => {
                  const isCaptain = member.userId === team.captainId || member.role === "captain";
                  return (
                    <li key={member.userId} className="flex items-center gap-3 py-3">
                      <PersonAvatar name={member.name} avatarUrl={member.avatarUrl} className={isCaptain ? "bg-lime-300 text-black" : undefined} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-white/85">{member.name}{member.handle && <span className="ml-2 font-mono text-[10px] uppercase tracking-[0.14em] text-white/35">@{member.handle}</span>}</p>
                        <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-white/35">Joined {formatDate(member.joinedAt)}</p>
                      </div>
                      {isCaptain ? <span className="inline-flex items-center gap-1 rounded-md border border-lime-300/30 bg-lime-300/10 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-lime-200"><Crown className="h-3 w-3" />Captain</span> : <RoleBadge role={member.role} />}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyState icon={Users} title="No players listed yet." className="py-8" />
            )}
          </Panel>

          <div className="space-y-6">
            <Panel eyebrow="Recent form" title="Latest matches">
              {recentMatches.length ? (
                <div className="space-y-2">{recentMatches.map(match => <MatchCard key={match.id} match={toMatchCard(team, match)} compact />)}</div>
              ) : (
                <EmptyState title="No matches played yet." description="Results appear here once this team plays a bracket match." className="py-8" />
              )}
            </Panel>

            <Panel eyebrow="Tournament history" title={`${history.length} event${history.length === 1 ? "" : "s"}`}>
              {history.length ? (
                <ul className="divide-y divide-white/[0.06]">
                  {history.map(entry => {
                    const tournament = entry.tournament;
                    if (!tournament) return null;
                    return (
                      <li key={entry.id}>
                        <Link href={`/tournaments/${tournament.id}`} className="flex flex-wrap items-center gap-3 py-3 transition-colors hover:text-lime-200">
                          <GameThumb game={tournament.game} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-white/85">{tournament.name}</p>
                            <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-white/35">{FORMAT_LABELS[tournament.format as TournamentFormat] ?? tournament.format} · {formatDate(tournament.startsAt)}{entry.seed ? ` · Seed ${entry.seed}` : ""}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            {entry.placement ? <span className="inline-flex items-center gap-1 rounded-md border border-lime-300/30 bg-lime-300/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-lime-200"><Trophy className="h-3 w-3" />{ordinal(entry.placement)}{entry.prizeCents ? ` · ${formatCents(entry.prizeCents)}` : ""}</span> : null}
                            <StatusPill status={tournament.status} />
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <EmptyState title="No tournament entries yet." description="Registrations and placements will show up here." action={<Link href="/tournaments" className="text-link">Browse tournaments</Link>} className="py-8" />
              )}
            </Panel>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
