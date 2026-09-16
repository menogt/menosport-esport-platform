import { Link } from "wouter";
import { toast } from "sonner";
import { ArrowUpRight, CalendarDays, Inbox, Shield, Swords, Trophy, UserRound, Users } from "lucide-react";
import type { MatchStatus, RegistrationStatus, TournamentFormat, TournamentStatus } from "@shared/arena";
import { FORMAT_LABELS, formatCents, ordinal } from "@shared/arena";
import DashboardLayout from "@/components/DashboardLayout";
import { CheckInButton } from "@/components/CheckInButton";
import { ClanTagBadge } from "@/components/ClanTagBadge";
import { GameThumb } from "@/components/GameThumb";
import { NotificationPanel, type NotificationView } from "@/components/NotificationPanel";
import { StatusPill } from "@/components/StatusPill";
import { MatchCard, type MatchCardView } from "@/components/cards/MatchCard";
import { TeamCard } from "@/components/cards/TeamCard";
import { EmptyState, ErrorNotice, PageHeading, Panel, SkeletonBlock, Stat } from "@/components/site/Primitives";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";

// ---------------------------------------------------------------------------
// Shapes returned by dashboard.player() when a database is configured. The
// no-database fallback returns empty arrays for these keys, so the casts below
// only narrow a loose `Record<string, unknown>` union to the real contract.
// ---------------------------------------------------------------------------

type TournamentMini = {
  id: number; name: string; game: string; gameSlug: string | null; status: TournamentStatus; startsAt: Date | string;
  checkinOpensAt: Date | string | null; format: TournamentFormat; prizePoolCents: number; bestOf: number;
};
type TeamMini = { id: number; name: string; tag: string; logoUrl: string | null };
type RegistrationItem = {
  id: number; status: RegistrationStatus; checkedInAt: Date | string | null; seed: number | null; createdAt: Date | string;
  tournament: TournamentMini | null; team: TeamMini | null; canCheckIn: boolean;
};
type HistoryItem = RegistrationItem & { placement: number | null; prizeCents: number; payoutStatus: string | null };
type TeamInviteItem = {
  id: number; role: string; message: string | null;
  team: { id: number; name: string; tag: string; game: string } | null;
  inviter: { id: number; name: string | null } | null;
};
type DashboardMatch = {
  id: number; tournamentId: number; tournamentName: string | null; game: string | null; status: MatchStatus; bracket: string; round: number; bestOf: number;
  scheduledAt: Date | string | null; completedAt: Date | string | null; streamUrl: string | null;
  team: TeamMini | null; opponent: (TeamMini & { clanTag: string | null }) | null; scoreFor: number; scoreAgainst: number; won: boolean | null;
};

const BRACKET_LABELS: Record<string, string> = { winners: "Winners", losers: "Losers", grand_final: "Grand final", round_robin: "Round robin", swiss: "Swiss" };

function toMatchCard(match: DashboardMatch): MatchCardView {
  const completed = match.status === "completed";
  return {
    id: match.id,
    status: match.status,
    homeTeam: match.team ? { id: match.team.id, name: match.team.name, tag: match.team.tag } : null,
    awayTeam: match.opponent ? { id: match.opponent.id, name: match.opponent.name, tag: match.opponent.tag, clan: match.opponent.clanTag ? { tag: match.opponent.clanTag } : null } : null,
    homeScore: match.scoreFor,
    awayScore: match.scoreAgainst,
    scheduledAt: match.scheduledAt,
    roundLabel: `${BRACKET_LABELS[match.bracket] ?? match.bracket} · Round ${match.round} · Bo${match.bestOf}`,
    tournament: match.tournamentName ? { id: match.tournamentId, name: match.tournamentName, game: match.game ?? "" } : null,
    game: match.game,
    streamUrl: match.streamUrl,
    winnerTeamId: completed && match.won !== null ? (match.won ? match.team?.id ?? null : match.opponent?.id ?? null) : null,
  };
}

function isCheckinWindowOpen(tournament: TournamentMini | null) {
  if (!tournament) return false;
  if (tournament.status === "checkin") return true;
  return tournament.status === "registration" && Boolean(tournament.checkinOpensAt) && new Date(tournament.checkinOpensAt!).getTime() <= Date.now();
}

function formatDate(value: Date | string | null | undefined) {
  if (!value) return "TBD";
  return new Date(value).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}

// ---------------------------------------------------------------------------

export default function PlayerDashboard() {
  const utils = trpc.useUtils();
  const dashboard = trpc.dashboard.player.useQuery();
  const teamInvites = trpc.teams.invites.mine.useQuery();
  const clanInvites = trpc.clans.invites.mine.useQuery();

  const refreshAll = () => {
    void utils.dashboard.player.invalidate();
    void utils.teams.invites.mine.invalidate();
    void utils.clans.invites.mine.invalidate();
    void utils.notifications.invalidate();
  };

  const checkIn = trpc.tournaments.checkIn.useMutation({
    onSuccess: () => { toast.success("Checked in"); void utils.dashboard.player.invalidate(); void utils.tournaments.invalidate(); },
    onError: error => toast.error("Check-in failed", { description: error.message }),
  });
  const respondTeam = trpc.teams.invites.respond.useMutation({
    onSuccess: (_result, variables) => { toast.success(variables.accept ? "You joined the team" : "Invite declined"); refreshAll(); void utils.teams.invalidate(); },
    onError: error => toast.error("Could not respond to invite", { description: error.message }),
  });
  const respondClan = trpc.clans.invites.respond.useMutation({
    onSuccess: (_result, variables) => { toast.success(variables.accept ? "Clan invite accepted" : "Invite declined"); refreshAll(); void utils.clans.invalidate(); },
    onError: error => toast.error("Could not respond to invite", { description: error.message }),
  });
  const markRead = trpc.notifications.markRead.useMutation({ onSuccess: refreshAll, onError: error => toast.error("Could not update notifications", { description: error.message }) });

  const data = dashboard.data;
  const profile = data?.profile;
  // `name` only exists on the database-backed profile; the legacy fallback omits it.
  const profileName = (profile as { name?: string | null } | undefined)?.name ?? null;
  const stats = data?.stats;
  const registrations = (data?.registrations ?? []) as RegistrationItem[];
  const upcoming = (data?.upcomingMatches ?? []) as DashboardMatch[];
  const results = (data?.recentResults ?? []) as DashboardMatch[];
  const history = (data?.tournamentHistory ?? []) as HistoryItem[];
  const teams = data?.teams ?? [];
  const clan = data?.clan ?? null;
  const notifications: NotificationView[] = ((data?.notifications?.latest ?? []) as Record<string, any>[]).map(row => ({ id: Number(row.id), kind: row.kind, title: row.title, body: row.body, href: row.href ?? null, readAt: row.readAt ?? null, createdAt: row.createdAt }));
  const activeRegistrations = registrations.filter(item => item.status !== "withdrawn" && item.tournament && item.tournament.status !== "completed" && item.tournament.status !== "cancelled");
  const pendingInviteTotal = (data?.pendingInvites?.team ?? 0) + (data?.pendingInvites?.clan ?? 0);
  // The server spreads a loosely typed row, so `id`, `role`, and `message` are not visible to the client type.
  const teamInviteItems = (teamInvites.data ?? []) as unknown as TeamInviteItem[];
  const inviteRows = teamInviteItems.length + (clanInvites.data ?? []).length;

  return (
    <DashboardLayout>
      <div className="px-5 py-8 text-white sm:px-8 lg:px-12">
        <div className="mx-auto max-w-[1400px] space-y-8">
          {dashboard.isLoading ? (
            <div className="space-y-6"><SkeletonBlock className="h-28" /><div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">{Array.from({ length: 6 }).map((_, i) => <SkeletonBlock key={i} className="h-24" />)}</div><SkeletonBlock className="h-64" /></div>
          ) : dashboard.isError ? (
            <ErrorNotice message={dashboard.error.message} />
          ) : (
            <>
              <PageHeading
                eyebrow="Player dashboard"
                title={<span>Welcome back, <span className="text-lime-300">{profile?.handle ?? "competitor"}</span>.</span>}
                description={<span className="inline-flex flex-wrap items-center gap-2">{profileName && <span>{profileName}</span>}{profile?.region && <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-white/45">{profile.region}</span>}{profile?.primaryGame && <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.16em] text-white/45"><GameThumb game={profile.primaryGame} /> {profile.primaryGame}</span>}</span>}
                action={
                  <div className="flex flex-wrap gap-2">
                    <Link href="/profile"><Button variant="outline" className="border-white/10 bg-white/[0.04] text-white hover:bg-white/[0.08]"><UserRound className="mr-2 h-4 w-4" />Edit profile</Button></Link>
                    <Link href="/tournaments"><Button className="bg-lime-300 text-black hover:bg-lime-200">Find tournaments <ArrowUpRight className="ml-2 h-4 w-4" /></Button></Link>
                  </div>
                }
              />

              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                <Stat label="Wins" value={stats?.wins ?? 0} />
                <Stat label="Losses" value={stats?.losses ?? 0} />
                <Stat label="Win rate" value={`${stats?.winRate ?? 0}%`} />
                <Stat label="Form" value={stats?.formStreak ?? "—"} hint="Latest streak" />
                <Stat label="Tournaments" value={stats?.tournamentsPlayed ?? 0} hint="Entered" />
                <Stat label="Titles" value={stats?.titles ?? 0} hint="First-place finishes" />
              </div>

              <div className="grid gap-6 xl:grid-cols-[1.35fr_0.65fr]">
                <div className="space-y-6">
                  <Panel eyebrow="Registrations" title="Your tournament entries" action={<Link href="/tournaments" className="text-link text-xs text-white/70">Browse tournaments</Link>}>
                    {activeRegistrations.length === 0 ? (
                      <EmptyState icon={Trophy} title="No active registrations" description="Register one of your teams for an open tournament to see check-in windows and seeds here." action={<Link href="/tournaments"><Button size="sm" className="bg-lime-300 text-black hover:bg-lime-200">Open tournaments</Button></Link>} />
                    ) : (
                      <ul className="divide-y divide-white/[0.06]">
                        {activeRegistrations.map(item => {
                          const tournament = item.tournament!;
                          const windowOpen = isCheckinWindowOpen(tournament);
                          return (
                            <li key={item.id} className="flex flex-col gap-4 py-4 first:pt-0 last:pb-0 md:flex-row md:items-center md:justify-between">
                              <div className="flex min-w-0 items-center gap-3">
                                <GameThumb game={tournament.game} size="md" />
                                <div className="min-w-0">
                                  <Link href={`/tournaments/${tournament.id}`} className="block truncate text-sm font-semibold text-white hover:text-lime-300">{tournament.name}</Link>
                                  <p className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-white/40">
                                    <span>{FORMAT_LABELS[tournament.format] ?? tournament.format}</span><span>·</span><span>{formatDate(tournament.startsAt)}</span>
                                    {item.team && <><span>·</span><span>{item.team.tag} {item.team.name}</span></>}
                                    {item.seed != null && <><span>·</span><span>Seed {item.seed}</span></>}
                                  </p>
                                </div>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 md:justify-end">
                                <StatusPill status={tournament.status} />
                                <StatusPill status={item.status} />
                                {item.team && !(windowOpen && !item.canCheckIn && item.status === "confirmed") && (
                                  <CheckInButton
                                    status={item.status}
                                    open={item.canCheckIn}
                                    opensAt={windowOpen ? null : tournament.checkinOpensAt}
                                    checkedInAt={item.checkedInAt}
                                    pending={checkIn.isPending && checkIn.variables?.tournamentId === tournament.id}
                                    onCheckIn={() => checkIn.mutate({ tournamentId: tournament.id, teamId: item.team!.id })}
                                    className="h-10"
                                  />
                                )}
                                {windowOpen && !item.canCheckIn && item.status === "confirmed" && <span className="text-xs text-white/40">Only the captain or a manager can check in.</span>}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </Panel>

                  <Panel eyebrow="Schedule" title="Upcoming matches">
                    {upcoming.length === 0 ? (
                      <EmptyState icon={CalendarDays} title="Nothing scheduled" description="Matches appear here once a bracket that includes one of your teams is generated." />
                    ) : (
                      <div className="space-y-3">{upcoming.map(match => <MatchCard key={match.id} match={toMatchCard(match)} />)}</div>
                    )}
                  </Panel>

                  <Panel eyebrow="Results" title="Recent results">
                    {results.length === 0 ? (
                      <EmptyState icon={Swords} title="No completed matches yet" description="Your last eight results will be listed here with scores and opponents." />
                    ) : (
                      <div className="space-y-3">
                        {results.map(match => (
                          <div key={match.id} className="flex items-center gap-3">
                            <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg font-mono text-xs font-bold ${match.won ? "bg-lime-300/15 text-lime-200" : "bg-red-400/10 text-red-200"}`}>{match.won ? "W" : "L"}</span>
                            <MatchCard match={toMatchCard(match)} compact className="flex-1" />
                          </div>
                        ))}
                      </div>
                    )}
                  </Panel>

                  <Panel eyebrow="History" title="Tournament history">
                    {history.length === 0 ? (
                      <EmptyState icon={Trophy} title="No completed tournaments" description="Placements and prize payouts show up here after a tournament you entered finishes." />
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[640px] text-left text-sm">
                          <thead className="font-mono text-[9px] uppercase tracking-[0.18em] text-white/40"><tr><th className="pb-3 pr-4 font-medium">Tournament</th><th className="pb-3 pr-4 font-medium">Team</th><th className="pb-3 pr-4 font-medium">Placement</th><th className="pb-3 pr-4 font-medium">Prize</th><th className="pb-3 font-medium">Payout</th></tr></thead>
                          <tbody className="divide-y divide-white/[0.06]">
                            {history.map(item => (
                              <tr key={item.id}>
                                <td className="py-3 pr-4"><Link href={`/tournaments/${item.tournament!.id}`} className="inline-flex items-center gap-2 font-semibold text-white hover:text-lime-300"><GameThumb game={item.tournament!.game} /> {item.tournament!.name}</Link><p className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-white/35">{formatDate(item.tournament!.startsAt)}</p></td>
                                <td className="py-3 pr-4 text-white/70">{item.team ? `${item.team.tag} ${item.team.name}` : "—"}</td>
                                <td className="py-3 pr-4 font-mono text-white">{item.placement ? ordinal(item.placement) : "—"}</td>
                                <td className="py-3 pr-4 font-mono text-white">{item.prizeCents ? formatCents(item.prizeCents) : "—"}</td>
                                <td className="py-3">{item.payoutStatus ? <StatusPill status={item.payoutStatus} /> : <span className="text-white/30">—</span>}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </Panel>
                </div>

                <div className="space-y-6">
                  <Panel eyebrow="Teams" title="Your rosters" action={<Link href="/dashboard/team" className="text-link text-xs text-white/70">Team operations</Link>}>
                    {teams.length === 0 ? (
                      <EmptyState icon={Users} title="You are not on a team yet" description="Create a team or accept an invite to start competing." action={<Link href="/dashboard/team"><Button size="sm" className="bg-lime-300 text-black hover:bg-lime-200">Create a team</Button></Link>} />
                    ) : (
                      <div className="space-y-3">{teams.map(team => <TeamCard key={team.id} team={team} />)}</div>
                    )}
                  </Panel>

                  <Panel eyebrow="Clan" title="Organisation" action={<Link href="/dashboard/clan" className="text-link text-xs text-white/70">Clan desk</Link>}>
                    {clan ? (
                      <Link href={clan.id ? `/clans/${clan.id}` : "/dashboard/clan"} className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition-colors hover:border-lime-300/40">
                        <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-2xl border border-white/10 bg-white/[0.06] font-mono text-xs font-bold text-white/80">{clan.logoUrl ? <img src={clan.logoUrl} alt={clan.name} className="h-full w-full object-cover" /> : <Shield className="h-5 w-5 text-lime-300" />}</span>
                        <div className="min-w-0 flex-1">
                          <p className="flex items-center gap-2 font-display text-lg font-semibold tracking-[-0.03em] text-white"><span className="truncate">{clan.name}</span><ClanTagBadge clan={clan} link={false} /></p>
                          <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-white/40">{clan.myRole ? `Your role: ${clan.myRole}` : "Affiliated through your team"}</p>
                        </div>
                        <ArrowUpRight className="h-4 w-4 text-white/25" />
                      </Link>
                    ) : (
                      <EmptyState icon={Shield} title="Independent" description="Join or found a clan to compete under an organisation tag." action={<Link href="/dashboard/clan"><Button size="sm" variant="outline" className="border-white/10 bg-white/[0.04] text-white hover:bg-white/[0.08]">Open clan desk</Button></Link>} />
                    )}
                  </Panel>

                  <Panel eyebrow="Invites" title={<span>Pending invites{pendingInviteTotal > 0 && <span className="ml-2 rounded-full bg-lime-300 px-1.5 py-0.5 align-middle font-mono text-[9px] font-bold text-black">{pendingInviteTotal}</span>}</span>}>
                    {teamInvites.isLoading || clanInvites.isLoading ? (
                      <SkeletonBlock className="h-20" />
                    ) : inviteRows === 0 ? (
                      <EmptyState icon={Inbox} title="No pending invites" description="Team and clan invites addressed to you will appear here." className="py-8" />
                    ) : (
                      <ul className="space-y-3">
                        {teamInviteItems.map(invite => (
                          <li key={`team-${invite.id}`} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-lime-300">Team invite · {invite.role}</p>
                            <p className="mt-1 text-sm font-semibold text-white">{invite.team ? `${invite.team.tag} ${invite.team.name}` : "Team"}</p>
                            <p className="mt-0.5 text-xs text-white/45">From {invite.inviter?.name ?? "team manager"}{invite.team?.game ? ` · ${invite.team.game}` : ""}</p>
                            {invite.message && <p className="mt-2 text-xs leading-5 text-white/60">“{invite.message}”</p>}
                            <div className="mt-3 flex gap-2">
                              <Button size="sm" disabled={respondTeam.isPending} onClick={() => respondTeam.mutate({ inviteId: invite.id, accept: true })} className="bg-lime-300 text-black hover:bg-lime-200">Accept</Button>
                              <Button size="sm" variant="outline" disabled={respondTeam.isPending} onClick={() => respondTeam.mutate({ inviteId: invite.id, accept: false })} className="border-white/10 bg-transparent text-white/70 hover:bg-white/[0.06]">Decline</Button>
                            </div>
                          </li>
                        ))}
                        {(clanInvites.data ?? []).map(invite => (
                          <li key={`clan-${invite.id}`} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-lime-300">{invite.kind === "team" || invite.kind === "team_request" ? "Clan invite for your team" : "Clan invite"} · {invite.role}</p>
                            <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-white"><span>{invite.clan?.name ?? "Clan"}</span><ClanTagBadge clan={invite.clan} link={false} /></p>
                            {invite.team && <p className="mt-0.5 text-xs text-white/45">For {invite.team.tag} {invite.team.name}</p>}
                            {invite.message && <p className="mt-2 text-xs leading-5 text-white/60">“{invite.message}”</p>}
                            <div className="mt-3 flex gap-2">
                              <Button size="sm" disabled={respondClan.isPending} onClick={() => respondClan.mutate({ inviteId: invite.id, accept: true })} className="bg-lime-300 text-black hover:bg-lime-200">Accept</Button>
                              <Button size="sm" variant="outline" disabled={respondClan.isPending} onClick={() => respondClan.mutate({ inviteId: invite.id, accept: false })} className="border-white/10 bg-transparent text-white/70 hover:bg-white/[0.06]">Decline</Button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Panel>

                  <NotificationPanel
                    notifications={notifications}
                    onMarkAllRead={() => markRead.mutate({})}
                    onMarkRead={id => markRead.mutate({ ids: [id] })}
                    emptyText="No notifications yet."
                  />
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
