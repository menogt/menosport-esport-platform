import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useParams } from "wouter";
import { toast } from "sonner";
import type { inferRouterOutputs } from "@trpc/server";
import { AlertTriangle, ArrowUpRight, CalendarClock, ExternalLink, Flag, GitBranch, Megaphone, MessageCircle, Pencil, Pin, Play, Radio, Shield, Trophy, Users } from "lucide-react";
import { FORMAT_LABELS, TOURNAMENT_FORMATS, TOURNAMENT_STATUS_LABELS, formatCents, ordinal, type TournamentFormat, type TournamentStatus } from "@shared/arena";
import { findGame } from "@shared/games";
import type { AppRouter } from "../../../server/routers";
import { useAuth } from "@/_core/hooks/useAuth";
import PublicLayout from "@/components/site/PublicLayout";
import { EmptyState, ErrorNotice, Panel, SkeletonBlock, Stat } from "@/components/site/Primitives";
import GameHeaderBanner from "@/components/GameHeaderBanner";
import { GameSelect } from "@/components/GameSelect";
import { GameThumb } from "@/components/GameThumb";
import BracketView, { BracketLegend } from "@/components/BracketView";
import { StandingsTable } from "@/components/StandingsTable";
import { PrizePoolCard } from "@/components/PrizePoolCard";
import { MatchCard } from "@/components/cards/MatchCard";
import { TeamAvatar } from "@/components/cards/TeamCard";
import { ClanTagBadge } from "@/components/ClanTagBadge";
import { CheckInButton } from "@/components/CheckInButton";
import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useRealtimeTables } from "@/hooks/useRealtimeTables";
import { streamEmbedUrl } from "@/lib/streamEmbed";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";

type Outputs = inferRouterOutputs<AppRouter>;
type TournamentDetail = NonNullable<Outputs["tournaments"]["byId"]>;
type MatchView = Outputs["matches"]["byTournament"][number];
type Viewer = NonNullable<TournamentDetail["viewer"]>;

const TABS = ["overview", "teams", "bracket", "schedule", "standings", "rules", "prize", "stream", "announcements"] as const;
type Tab = (typeof TABS)[number];

/** Mirrors STATUS_FLOW in server/domain/tournaments.ts. */
const STATUS_FLOW: Record<TournamentStatus, TournamentStatus[]> = {
  draft: ["registration", "cancelled"],
  registration: ["checkin", "cancelled"],
  checkin: ["live", "cancelled"],
  live: ["completed", "cancelled"],
  completed: ["cancelled"],
  cancelled: [],
};

const fmtDate = (value: Date | string | null | undefined, withTime = true) =>
  value ? new Date(value).toLocaleString([], withTime ? { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" } : { month: "short", day: "numeric", year: "numeric" }) : "TBD";

function toLocalInput(value: Date | string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const fieldClass = "mt-2 border-white/10 bg-white/[0.04] text-white placeholder:text-white/30";
const selectClass = "mt-2 h-10 w-full rounded-md border border-white/10 bg-white/[0.04] px-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-lime-300/60 [&>option]:bg-[#101510]";

function initialTab(): Tab {
  if (typeof window === "undefined") return "overview";
  const hash = window.location.hash.replace("#", "");
  return (TABS as readonly string[]).includes(hash) ? (hash as Tab) : "overview";
}

export default function TournamentDetailPage() {
  const params = useParams<{ id: string }>();
  const tournamentId = Number(params.id);
  const valid = Number.isInteger(tournamentId) && tournamentId > 0;

  if (!valid) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-3xl px-4 py-24 sm:px-6">
          <EmptyState icon={Trophy} title="That tournament link is not valid" description="Tournament pages use a numeric id, e.g. /tournaments/12." action={<Button asChild className="bg-lime-300 text-black hover:bg-lime-200"><Link href="/tournaments">Browse tournaments</Link></Button>} />
        </div>
      </PublicLayout>
    );
  }

  return <TournamentDetail tournamentId={tournamentId} />;
}

function TournamentDetail({ tournamentId }: { tournamentId: number }) {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const utils = trpc.useUtils();
  const [tab, setTab] = useState<Tab>(initialTab);

  const detail = trpc.tournaments.byId.useQuery({ tournamentId });
  const matches = trpc.matches.byTournament.useQuery({ tournamentId });

  useRealtimeTables(
    [
      { table: "matches", filter: `tournament_id=eq.${tournamentId}` },
      { table: "tournament_registrations", filter: `tournament_id=eq.${tournamentId}` },
    ],
    () => {
      void utils.matches.byTournament.invalidate({ tournamentId });
      void utils.tournaments.byId.invalidate({ tournamentId });
      void utils.tournaments.standings.invalidate({ tournamentId });
    },
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = `${window.location.pathname}${window.location.search}${tab === "overview" ? "" : `#${tab}`}`;
    if (window.location.hash !== (tab === "overview" ? "" : `#${tab}`)) window.history.replaceState(null, "", url);
  }, [tab]);

  // Follow in-page anchors such as the "#rules" link in the registration dialog.
  useEffect(() => {
    const onHashChange = () => setTab(initialTab());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  if (detail.isLoading) {
    return (
      <PublicLayout>
        <SkeletonBlock className="aspect-[21/9] max-h-[420px] min-h-[240px] w-full rounded-none" />
        <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
          <SkeletonBlock className="h-12 w-2/3" />
          <SkeletonBlock className="h-64" />
        </div>
      </PublicLayout>
    );
  }
  if (detail.isError) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-3xl px-4 py-24 sm:px-6">
          {detail.error.data?.code === "NOT_FOUND" ? (
            <EmptyState icon={Trophy} title="Tournament not found" description={`No tournament exists for #${tournamentId}.`} action={<Button asChild className="bg-lime-300 text-black hover:bg-lime-200"><Link href="/tournaments">Browse tournaments</Link></Button>} />
          ) : (
            <ErrorNotice message={detail.error.message || "The tournament could not be loaded."} />
          )}
        </div>
      </PublicLayout>
    );
  }
  if (!detail.data) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-3xl px-4 py-24 sm:px-6">
          <EmptyState icon={Trophy} title="Tournament not found" description={`No tournament exists for #${tournamentId}.`} action={<Button asChild className="bg-lime-300 text-black hover:bg-lime-200"><Link href="/tournaments">Browse tournaments</Link></Button>} />
        </div>
      </PublicLayout>
    );
  }

  const tournament = detail.data;
  const viewer = tournament.viewer;
  const game = findGame(tournament.game);
  const matchRows = matches.data ?? [];
  const myTeamId = viewer?.registration?.teamId ?? null;
  const activeRegistrations = tournament.registrations.filter(row => row.status !== "withdrawn");

  return (
    <PublicLayout>
      <GameHeaderBanner game={tournament.game} imageUrl={tournament.bannerUrl} variant="hero">
        <div className="mx-auto flex h-full max-w-7xl flex-col justify-end px-4 pb-8 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill status={tournament.status} />
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/40 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.16em] text-white/70"><GameThumb game={tournament.game} size="sm" /> {game?.name ?? tournament.game}</span>
            <span className="rounded-full border border-white/15 bg-black/40 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.16em] text-white/70">{FORMAT_LABELS[tournament.format]}</span>
            {tournament.clanEligible && <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/40 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.16em] text-white/70"><Shield className="h-3 w-3" /> Clan eligible</span>}
          </div>
          <h1 className="mt-4 max-w-4xl font-display text-4xl font-semibold tracking-[-0.06em] text-white md:text-6xl">{tournament.name}</h1>
          <p className="mt-3 font-mono text-[11px] uppercase tracking-[0.18em] text-white/60">
            Starts {fmtDate(tournament.startsAt)}{tournament.region ? ` · ${tournament.region}` : ""}{tournament.sponsorName ? ` · Presented by ${tournament.sponsorName}` : ""}
          </p>
        </div>
      </GameHeaderBanner>

      <div className="mx-auto max-w-7xl px-4 pb-24 sm:px-6 lg:px-8">
        {/* Key figures + actions */}
        <div className="-mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Prize pool" value={formatCents(tournament.prize.totalCents)} hint={tournament.entryFeeCents ? `Entry ${formatCents(tournament.entryFeeCents)}` : "Free entry"} />
            <Stat label="Teams" value={`${tournament.registeredCount} / ${tournament.maxTeams}`} hint={`${tournament.checkedInCount} checked in`} />
            <Stat label="Matches" value={tournament.matchSummary.total} hint={tournament.matchSummary.live ? `${tournament.matchSummary.live} live now` : `${tournament.matchSummary.completed} completed`} />
            <Stat label="Series" value={`BO${tournament.bestOf}`} hint={tournament.bracketPublishedAt ? "Bracket published" : "Bracket pending"} />
          </div>
          <ActionPanel tournament={tournament} viewer={viewer} signedIn={isAuthenticated} authLoading={authLoading} hasMatches={matchRows.length > 0} />
        </div>

        <Tabs value={tab} onValueChange={value => setTab(value as Tab)} className="mt-10">
          <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <TabsList className="h-auto w-max gap-1 rounded-2xl border border-white/10 bg-white/[0.03] p-1">
              {TABS.map(key => (
                <TabsTrigger key={key} value={key} className="rounded-xl px-3.5 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-white/50 data-[state=active]:bg-lime-300 data-[state=active]:text-black">
                  {key}{key === "teams" ? ` · ${activeRegistrations.length}` : key === "bracket" && tournament.matchSummary.live ? ` · ${tournament.matchSummary.live} live` : ""}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          <TabsContent value="overview" className="mt-8"><OverviewTab tournament={tournament} /></TabsContent>
          <TabsContent value="teams" className="mt-8"><TeamsTab tournament={tournament} myTeamId={myTeamId} /></TabsContent>
          <TabsContent value="bracket" className="mt-8">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <BracketLegend />
              <Link href={`/brackets/${tournament.id}`} className="text-link inline-flex items-center gap-1.5 text-xs text-white/70">Full-screen bracket <ArrowUpRight size={14} /></Link>
            </div>
            {matches.isLoading ? <SkeletonBlock className="h-72" /> : matches.isError ? <ErrorNotice message="The bracket could not be loaded." /> : <BracketView matches={matchRows} format={tournament.format} highlightTeamId={myTeamId} />}
          </TabsContent>
          <TabsContent value="schedule" className="mt-8"><ScheduleTab tournament={tournament} matches={matchRows} loading={matches.isLoading} /></TabsContent>
          <TabsContent value="standings" className="mt-8"><StandingsTab tournamentId={tournament.id} myTeamId={myTeamId} active={tab === "standings"} /></TabsContent>
          <TabsContent value="rules" className="mt-8"><RulesTab tournament={tournament} /></TabsContent>
          <TabsContent value="prize" className="mt-8"><PrizeTab tournament={tournament} active={tab === "prize"} /></TabsContent>
          <TabsContent value="stream" className="mt-8"><StreamTab tournament={tournament} /></TabsContent>
          <TabsContent value="announcements" className="mt-8"><AnnouncementsTab tournament={tournament} canManage={Boolean(viewer?.canManage)} /></TabsContent>
        </Tabs>
      </div>
    </PublicLayout>
  );
}

// ---------------------------------------------------------------------------
// Actions: register / withdraw / check-in / organizer controls
// ---------------------------------------------------------------------------

function ActionPanel({ tournament, viewer, signedIn, authLoading, hasMatches }: { tournament: TournamentDetail; viewer: Viewer | null; signedIn: boolean; authLoading: boolean; hasMatches: boolean }) {
  const utils = trpc.useUtils();
  const [registerOpen, setRegisterOpen] = useState(false);
  const refresh = () => Promise.all([utils.tournaments.byId.invalidate({ tournamentId: tournament.id }), utils.matches.byTournament.invalidate({ tournamentId: tournament.id })]);

  const withdraw = trpc.tournaments.withdraw.useMutation({
    onSuccess: () => { toast.success("Registration withdrawn"); void refresh(); },
    onError: error => toast.error("Could not withdraw", { description: error.message }),
  });
  const checkIn = trpc.tournaments.checkIn.useMutation({
    onSuccess: () => { toast.success("Checked in", { description: "Your slot in the bracket is secured." }); void refresh(); },
    onError: error => toast.error("Check-in failed", { description: error.message }),
  });

  const registration = viewer?.registration && viewer.registration.status !== "withdrawn" ? viewer.registration : null;
  const acceptsRegistrations = tournament.status === "registration" || tournament.status === "checkin";
  const checkInOpen = tournament.status === "checkin" || (tournament.status === "live" && !tournament.bracketPublishedAt);

  return (
    <Panel eyebrow="Your status" title={registration ? registration.team?.name ?? "Registered" : signedIn ? "Not registered" : "Join the bracket"} className="self-start">
      {authLoading ? (
        <SkeletonBlock className="h-12" />
      ) : !signedIn ? (
        <div className="space-y-3">
          <p className="text-sm leading-6 text-white/55">Sign in to register a team, check in, and report results.</p>
          <Button asChild className="h-12 w-full rounded-xl bg-lime-300 font-semibold text-black hover:bg-lime-200"><Link href="/login">Sign in to register</Link></Button>
        </div>
      ) : registration ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-sm text-white/70">
            <StatusPill status={registration.status} />
            {registration.seed != null && <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/45">Seed #{registration.seed}</span>}
          </div>
          <CheckInButton
            status={registration.status}
            open={checkInOpen}
            opensAt={tournament.checkinOpensAt}
            checkedInAt={registration.checkedInAt}
            pending={checkIn.isPending}
            onCheckIn={() => checkIn.mutate({ tournamentId: tournament.id, teamId: registration.teamId })}
            className="w-full justify-center"
          />
          {acceptsRegistrations && (
            <Button variant="outline" disabled={withdraw.isPending} onClick={() => { if (window.confirm("Withdraw this team from the tournament?")) withdraw.mutate({ tournamentId: tournament.id, teamId: registration.teamId }); }} className="h-11 w-full rounded-xl border-white/15 bg-white/[0.04] text-white/70 hover:bg-white/[0.08]">
              {withdraw.isPending ? "Withdrawing…" : "Withdraw team"}
            </Button>
          )}
        </div>
      ) : acceptsRegistrations ? (
        <div className="space-y-3">
          {viewer && viewer.eligibleTeams.length > 0 ? (
            <>
              <p className="text-sm leading-6 text-white/55">{tournament.maxTeams - tournament.registeredCount > 0 ? `${tournament.maxTeams - tournament.registeredCount} slots left.` : "The bracket is full; new registrations may be waitlisted."}{tournament.entryFeeCents ? ` Entry fee ${formatCents(tournament.entryFeeCents)}.` : ""}</p>
              <Button onClick={() => setRegisterOpen(true)} className="h-12 w-full rounded-xl bg-lime-300 font-semibold text-black hover:bg-lime-200">Register a team</Button>
            </>
          ) : (
            <>
              <p className="text-sm leading-6 text-white/55">Only captains of a {findGame(tournament.game)?.shortName ?? tournament.game} team can register. Create or manage your team first.</p>
              <Button asChild variant="outline" className="h-11 w-full rounded-xl border-white/15 bg-white/[0.04] text-white hover:bg-white/[0.08]"><Link href="/dashboard/team">Go to team dashboard</Link></Button>
            </>
          )}
        </div>
      ) : (
        <p className="text-sm leading-6 text-white/55">{tournament.status === "live" ? "Registration is closed and the tournament is under way." : tournament.status === "completed" ? "This tournament has concluded." : tournament.status === "cancelled" ? "This tournament was cancelled." : "Registration has not opened yet."}</p>
      )}

      {viewer?.canManage && <OrganizerControls tournament={tournament} hasMatches={hasMatches} />}

      {viewer && (
        <RegisterDialog open={registerOpen} onOpenChange={setRegisterOpen} tournament={tournament} teams={viewer.eligibleTeams} onRegistered={() => { setRegisterOpen(false); void refresh(); }} />
      )}
    </Panel>
  );
}

function RegisterDialog({ open, onOpenChange, tournament, teams, onRegistered }: { open: boolean; onOpenChange: (value: boolean) => void; tournament: TournamentDetail; teams: Viewer["eligibleTeams"]; onRegistered: () => void }) {
  const [teamId, setTeamId] = useState<number>(teams[0]?.id ?? 0);
  const [accepted, setAccepted] = useState(false);
  useEffect(() => { if (open) { setTeamId(teams[0]?.id ?? 0); setAccepted(false); } }, [open, teams]);
  const register = trpc.tournaments.register.useMutation({
    onSuccess: () => { toast.success("Team registered", { description: `${teams.find(team => team.id === teamId)?.name ?? "Your team"} is in ${tournament.name}.` }); onRegistered(); },
    onError: error => toast.error("Registration failed", { description: error.message }),
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-white/10 bg-[#101510] text-white sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl tracking-[-0.04em]">Register for {tournament.name}</DialogTitle>
          <DialogDescription className="text-white/55">Pick the team you captain and accept the tournament rules.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={event => { event.preventDefault(); if (!teamId || !accepted) return; register.mutate({ tournamentId: tournament.id, teamId, acceptRules: true }); }}>
          <div>
            <Label htmlFor="register-team" className="text-white/55">Team</Label>
            <select id="register-team" value={teamId} onChange={event => setTeamId(Number(event.target.value))} className={selectClass}>
              {teams.map(team => <option key={team.id} value={team.id}>{team.name} [{team.tag}]{team.clan ? ` · ${team.clan.tag}` : ""}</option>)}
            </select>
          </div>
          {tournament.entryFeeCents > 0 && <p className="rounded-xl border border-amber-300/30 bg-amber-300/10 px-3 py-2 text-xs text-amber-100">Entry fee {formatCents(tournament.entryFeeCents)} is collected in sandbox mode after registration.</p>}
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3 text-sm text-white/70">
            <input type="checkbox" checked={accepted} onChange={event => setAccepted(event.target.checked)} className="mt-1 accent-lime-300" />
            <span>I have read the <a href="#rules" onClick={() => onOpenChange(false)} className="text-lime-300 underline-offset-2 hover:underline">tournament rules</a> and my roster will follow them.</span>
          </label>
          <DialogFooter>
            <Button type="submit" disabled={!teamId || !accepted || register.isPending} className="h-11 w-full rounded-xl bg-lime-300 font-semibold text-black hover:bg-lime-200">{register.isPending ? "Registering…" : "Confirm registration"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function OrganizerControls({ tournament, hasMatches }: { tournament: TournamentDetail; hasMatches: boolean }) {
  const utils = trpc.useUtils();
  const [checkedInOnly, setCheckedInOnly] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const refresh = () => Promise.all([utils.tournaments.byId.invalidate({ tournamentId: tournament.id }), utils.matches.byTournament.invalidate({ tournamentId: tournament.id }), utils.tournaments.standings.invalidate({ tournamentId: tournament.id })]);

  const setStatus = trpc.tournaments.setStatus.useMutation({
    onSuccess: (_, input) => { toast.success(`Status set to ${TOURNAMENT_STATUS_LABELS[input.status]}`); void refresh(); },
    onError: error => toast.error("Status change failed", { description: error.message }),
  });
  const generate = trpc.tournaments.generateBracket.useMutation({
    onSuccess: rows => { toast.success("Bracket generated", { description: `${rows.length} matches scheduled.` }); void refresh(); },
    onError: error => toast.error("Bracket generation failed", { description: error.message }),
  });
  const swiss = trpc.tournaments.nextSwissRound.useMutation({
    onSuccess: rows => { toast.success("Next Swiss round paired", { description: `${rows.length} matches created.` }); void refresh(); },
    onError: error => toast.error("Pairing failed", { description: error.message }),
  });

  const nextStatuses = STATUS_FLOW[tournament.status];
  const canGenerate = tournament.status === "checkin" || tournament.status === "live";
  const canEdit = tournament.status !== "completed" && tournament.status !== "cancelled";

  return (
    <div className="mt-6 space-y-4 border-t border-white/10 pt-5">
      <div className="flex items-center justify-between gap-2">
        <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-lime-300">Organizer controls</p>
        {canEdit && (
          <Button size="sm" variant="outline" onClick={() => setEditOpen(true)} className="h-7 rounded-lg border-white/15 bg-white/[0.04] px-2.5 text-xs text-white hover:bg-white/[0.08]">
            <Pencil className="mr-1.5 h-3 w-3" />Edit details
          </Button>
        )}
      </div>
      {nextStatuses.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {nextStatuses.map(status => (
            <Button
              key={status}
              size="sm"
              variant={status === "cancelled" ? "outline" : "default"}
              disabled={setStatus.isPending}
              onClick={() => { if (status !== "cancelled" || window.confirm("Cancel this tournament? Registered teams will be notified.")) setStatus.mutate({ tournamentId: tournament.id, status }); }}
              className={cn("rounded-lg", status === "cancelled" ? "border-red-400/30 bg-red-400/10 text-red-200 hover:bg-red-400/20" : "bg-white text-black hover:bg-white/90")}
            >
              {status === "cancelled" ? "Cancel tournament" : `Move to ${TOURNAMENT_STATUS_LABELS[status]}`}
            </Button>
          ))}
        </div>
      )}
      {canGenerate && (
        <div className="space-y-2 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs text-white/70">
            <input type="checkbox" checked={checkedInOnly} onChange={event => setCheckedInOnly(event.target.checked)} className="accent-lime-300" /> Only checked-in teams ({tournament.checkedInCount})
          </label>
          <Button
            size="sm"
            disabled={generate.isPending}
            onClick={() => { if (!hasMatches || window.confirm("Regenerate the bracket? Existing matches and results will be replaced.")) generate.mutate({ tournamentId: tournament.id, useCheckedInOnly: checkedInOnly, regenerate: hasMatches }); }}
            className="w-full rounded-lg bg-lime-300 text-black hover:bg-lime-200"
          >
            <GitBranch className="mr-2 h-3.5 w-3.5" />{generate.isPending ? "Generating…" : hasMatches ? "Regenerate bracket" : "Generate bracket"}
          </Button>
          {tournament.format === "swiss" && hasMatches && (
            <Button size="sm" variant="outline" disabled={swiss.isPending} onClick={() => swiss.mutate({ tournamentId: tournament.id })} className="w-full rounded-lg border-white/15 bg-white/[0.04] text-white hover:bg-white/[0.08]">
              {swiss.isPending ? "Pairing…" : "Pair next Swiss round"}
            </Button>
          )}
        </div>
      )}
      {canEdit && <EditTournamentDialog open={editOpen} onOpenChange={setEditOpen} tournament={tournament} onSaved={() => { setEditOpen(false); void refresh(); }} />}
    </div>
  );
}

function EditTournamentDialog({ open, onOpenChange, tournament, onSaved }: { open: boolean; onOpenChange: (value: boolean) => void; tournament: TournamentDetail; onSaved: () => void }) {
  const bracketLocked = Boolean(tournament.bracketPublishedAt);
  const [name, setName] = useState(tournament.name);
  const [game, setGame] = useState(tournament.game);
  const [format, setFormat] = useState<TournamentFormat>(tournament.format);
  const [bestOf, setBestOf] = useState(String(tournament.bestOf));
  const [maxTeams, setMaxTeams] = useState(String(tournament.maxTeams));
  const [startsAt, setStartsAt] = useState(() => toLocalInput(tournament.startsAt));
  const [registrationClosesAt, setRegistrationClosesAt] = useState(() => toLocalInput(tournament.registrationClosesAt));
  const [prizePool, setPrizePool] = useState(() => (tournament.prizePoolCents / 100).toFixed(2));
  const [entryFee, setEntryFee] = useState(() => (tournament.entryFeeCents / 100).toFixed(2));
  const [region, setRegion] = useState(tournament.region ?? "");
  const [sponsorName, setSponsorName] = useState(tournament.sponsorName ?? "");
  const [streamUrl, setStreamUrl] = useState(tournament.streamUrl ?? "");
  const [discordUrl, setDiscordUrl] = useState(tournament.discordUrl ?? "");
  const [description, setDescription] = useState(tournament.description ?? "");
  const [rules, setRules] = useState(tournament.rules ?? "");
  const [clanEligible, setClanEligible] = useState(tournament.clanEligible);

  useEffect(() => {
    if (!open) return;
    setName(tournament.name);
    setGame(tournament.game);
    setFormat(tournament.format);
    setBestOf(String(tournament.bestOf));
    setMaxTeams(String(tournament.maxTeams));
    setStartsAt(toLocalInput(tournament.startsAt));
    setRegistrationClosesAt(toLocalInput(tournament.registrationClosesAt));
    setPrizePool((tournament.prizePoolCents / 100).toFixed(2));
    setEntryFee((tournament.entryFeeCents / 100).toFixed(2));
    setRegion(tournament.region ?? "");
    setSponsorName(tournament.sponsorName ?? "");
    setStreamUrl(tournament.streamUrl ?? "");
    setDiscordUrl(tournament.discordUrl ?? "");
    setDescription(tournament.description ?? "");
    setRules(tournament.rules ?? "");
    setClanEligible(tournament.clanEligible);
  }, [open, tournament]);

  const update = trpc.tournaments.update.useMutation({
    onSuccess: () => { toast.success("Tournament updated"); onSaved(); },
    onError: error => toast.error("Update failed", { description: error.message }),
  });

  const toCents = (value: string) => Math.max(0, Math.round((Number(value) || 0) * 100));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto border-white/10 bg-[#101510] text-white sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl tracking-[-0.04em]">Edit tournament</DialogTitle>
          <DialogDescription className="text-white/55">
            {bracketLocked ? "Format and team capacity are locked because the bracket is published." : "Update schedule, rules, prize economics, or broadcast links."}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={event => {
            event.preventDefault();
            const parsedStart = new Date(startsAt);
            if (Number.isNaN(parsedStart.getTime())) { toast.error("Pick a valid start date."); return; }
            const parsedClose = registrationClosesAt ? new Date(registrationClosesAt) : undefined;
            if (parsedClose && Number.isNaN(parsedClose.getTime())) { toast.error("Pick a valid registration close date."); return; }
            update.mutate({
              tournamentId: tournament.id,
              name: name.trim(),
              game,
              ...(bracketLocked ? {} : { format, maxTeams: Math.min(256, Math.max(2, Number(maxTeams) || 2)) }),
              bestOf: Number(bestOf) as 1 | 3 | 5 | 7,
              startsAt: parsedStart,
              registrationClosesAt: parsedClose,
              prizePoolCents: toCents(prizePool),
              entryFeeCents: toCents(entryFee),
              region: region.trim() || undefined,
              sponsorName: sponsorName.trim() || undefined,
              streamUrl: streamUrl.trim() || undefined,
              discordUrl: discordUrl.trim() || undefined,
              description: description.trim() || undefined,
              rules: rules.trim() || undefined,
              clanEligible,
            });
          }}
        >
          <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
            <div><Label htmlFor="edit-t-name" className="text-white/55">Tournament name</Label><Input id="edit-t-name" required minLength={3} maxLength={120} value={name} onChange={e => setName(e.target.value)} className={fieldClass} /></div>
            <div><Label className="text-white/55">Game</Label><GameSelect required value={game} onChange={setGame} /></div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <Label htmlFor="edit-t-format" className="text-white/55">Format</Label>
              <select id="edit-t-format" disabled={bracketLocked} value={format} onChange={e => setFormat(e.target.value as TournamentFormat)} className={cn(selectClass, bracketLocked && "opacity-50")}>
                {TOURNAMENT_FORMATS.map(item => <option key={item} value={item}>{FORMAT_LABELS[item]}</option>)}
              </select>
            </div>
            <div>
              <Label htmlFor="edit-t-bo" className="text-white/55">Best of</Label>
              <select id="edit-t-bo" value={bestOf} onChange={e => setBestOf(e.target.value)} className={selectClass}>
                <option value="1">Best of 1</option>
                <option value="3">Best of 3</option>
                <option value="5">Best of 5</option>
                <option value="7">Best of 7</option>
              </select>
            </div>
            <div><Label htmlFor="edit-t-max" className="text-white/55">Max teams</Label><Input id="edit-t-max" type="number" min={2} max={256} disabled={bracketLocked} value={maxTeams} onChange={e => setMaxTeams(e.target.value)} className={fieldClass} /></div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><Label htmlFor="edit-t-start" className="text-white/55">Starts at</Label><Input id="edit-t-start" type="datetime-local" required value={startsAt} onChange={e => setStartsAt(e.target.value)} className={fieldClass} /></div>
            <div><Label htmlFor="edit-t-close" className="text-white/55">Registration closes</Label><Input id="edit-t-close" type="datetime-local" value={registrationClosesAt} onChange={e => setRegistrationClosesAt(e.target.value)} className={fieldClass} /></div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div><Label htmlFor="edit-t-prize" className="text-white/55">Prize pool (USD)</Label><Input id="edit-t-prize" type="number" step="0.01" min={0} value={prizePool} onChange={e => setPrizePool(e.target.value)} className={fieldClass} /></div>
            <div><Label htmlFor="edit-t-fee" className="text-white/55">Entry fee (USD)</Label><Input id="edit-t-fee" type="number" step="0.01" min={0} value={entryFee} onChange={e => setEntryFee(e.target.value)} className={fieldClass} /></div>
            <div><Label htmlFor="edit-t-region" className="text-white/55">Region</Label><Input id="edit-t-region" maxLength={60} value={region} onChange={e => setRegion(e.target.value)} placeholder="e.g. SEA, Global" className={fieldClass} /></div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div><Label htmlFor="edit-t-sponsor" className="text-white/55">Sponsor</Label><Input id="edit-t-sponsor" maxLength={120} value={sponsorName} onChange={e => setSponsorName(e.target.value)} className={fieldClass} /></div>
            <div><Label htmlFor="edit-t-stream" className="text-white/55">Stream URL</Label><Input id="edit-t-stream" type="url" maxLength={500} value={streamUrl} onChange={e => setStreamUrl(e.target.value)} placeholder="https://twitch.tv/…" className={fieldClass} /></div>
            <div><Label htmlFor="edit-t-discord" className="text-white/55">Discord URL</Label><Input id="edit-t-discord" type="url" maxLength={500} value={discordUrl} onChange={e => setDiscordUrl(e.target.value)} placeholder="https://discord.gg/…" className={fieldClass} /></div>
          </div>
          <div><Label htmlFor="edit-t-desc" className="text-white/55">Description</Label><Textarea id="edit-t-desc" maxLength={4000} value={description} onChange={e => setDescription(e.target.value)} className={cn(fieldClass, "min-h-20")} /></div>
          <div><Label htmlFor="edit-t-rules" className="text-white/55">Rules</Label><Textarea id="edit-t-rules" maxLength={8000} value={rules} onChange={e => setRules(e.target.value)} className={cn(fieldClass, "min-h-24")} /></div>
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3 text-sm text-white/70">
            <input type="checkbox" checked={clanEligible} onChange={e => setClanEligible(e.target.checked)} className="accent-lime-300" />
            Allow verified clan organizations to register
          </label>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="border-white/15 bg-white/[0.04] text-white hover:bg-white/[0.08]">Cancel</Button>
            <Button type="submit" disabled={update.isPending} className="bg-lime-300 font-semibold text-black hover:bg-lime-200">{update.isPending ? "Saving…" : "Save changes"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Tabs
// ---------------------------------------------------------------------------

function OverviewTab({ tournament }: { tournament: TournamentDetail }) {
  const game = findGame(tournament.game);
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-6">
        <Panel eyebrow="About" title={game?.name ?? tournament.game}>
          {tournament.description ? <p className="whitespace-pre-line text-sm leading-7 text-white/70">{tournament.description}</p> : <p className="text-sm text-white/40">The organizer has not written a description yet.</p>}
        </Panel>
        <div className="grid gap-3 sm:grid-cols-2">
          <InfoRow icon={CalendarClock} label="Starts" value={fmtDate(tournament.startsAt)} />
          <InfoRow icon={CalendarClock} label="Registration closes" value={fmtDate(tournament.registrationClosesAt)} />
          <InfoRow icon={CalendarClock} label="Check-in opens" value={fmtDate(tournament.checkinOpensAt)} />
          <InfoRow icon={Flag} label="Region" value={tournament.region ?? "Global"} />
          <InfoRow icon={Play} label="Series" value={`Best of ${tournament.bestOf} · ${FORMAT_LABELS[tournament.format]}`} />
          <InfoRow icon={Users} label="Capacity" value={`${tournament.registeredCount} of ${tournament.maxTeams} teams`} />
        </div>
      </div>
      <div className="space-y-4">
        <Panel eyebrow="Organizer" title={tournament.organizer?.name ?? "Meno Arena"}>
          <p className="text-xs leading-5 text-white/45">Tournament #{tournament.id} · created {fmtDate(tournament.createdAt, false)}</p>
          {tournament.sponsorName && <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.16em] text-white/45">Presented by <span className="text-white/80">{tournament.sponsorName}</span></p>}
          <div className="mt-4 flex flex-col gap-2">
            {tournament.discordUrl && <a href={tournament.discordUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white/80 hover:border-lime-300/40"><MessageCircle className="h-4 w-4 text-lime-300" /> Discord server <ExternalLink className="ml-auto h-3.5 w-3.5 text-white/35" /></a>}
            {tournament.streamUrl && <a href={tournament.streamUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white/80 hover:border-lime-300/40"><Radio className="h-4 w-4 text-lime-300" /> Stream <ExternalLink className="ml-auto h-3.5 w-3.5 text-white/35" /></a>}
          </div>
        </Panel>
      </div>
    </div>
  );
}

function InfoRow({ icon: Icon, label, value }: { icon: typeof CalendarClock; label: string; value: ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/[0.06] text-lime-300"><Icon className="h-4 w-4" /></span>
      <div className="min-w-0">
        <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-white/40">{label}</p>
        <p className="mt-0.5 truncate text-sm font-semibold text-white">{value}</p>
      </div>
    </div>
  );
}

function TeamsTab({ tournament, myTeamId }: { tournament: TournamentDetail; myTeamId: number | null }) {
  const rows = [...tournament.registrations].filter(row => row.status !== "withdrawn").sort((a, b) => (a.seed ?? 999) - (b.seed ?? 999) || a.createdAt.valueOf() - b.createdAt.valueOf());
  if (!rows.length) return <EmptyState icon={Users} title="No teams registered yet" description={tournament.status === "registration" ? "Registration is open. Be the first roster on the board." : "Registrations will appear here once teams sign up."} />;
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {rows.map(row => (
        <Link key={row.id} href={`/teams/${row.teamId}`} className={cn("group flex items-center gap-4 rounded-3xl border border-white/10 bg-white/[0.03] p-4 transition-colors hover:border-lime-300/40", myTeamId === row.teamId && "border-lime-300/40 bg-lime-300/[0.05]")}>
          <span className="w-8 shrink-0 font-mono text-xs text-white/40">{row.seed != null ? `#${row.seed}` : "—"}</span>
          <TeamAvatar team={row.team ?? { name: `Team ${row.teamId}`, tag: "T" }} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="truncate font-display text-base font-semibold tracking-[-0.03em] text-white">{row.team?.name ?? `Team ${row.teamId}`}</p>
              <ClanTagBadge clan={row.team?.clan} link={false} />
            </div>
            <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-white/40">{row.team?.tag ?? ""}{row.team ? ` · ${row.team.wins}–${row.team.losses}` : ""}{row.checkedInAt ? ` · in at ${new Date(row.checkedInAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}</p>
          </div>
          <StatusPill status={row.status} />
          <ArrowUpRight className="h-4 w-4 text-white/25 transition-colors group-hover:text-lime-300" />
        </Link>
      ))}
    </div>
  );
}

function ScheduleTab({ tournament, matches, loading }: { tournament: TournamentDetail; matches: MatchView[]; loading: boolean }) {
  const ordered = useMemo(() => [...matches].sort((a, b) => {
    const at = a.scheduledAt ? new Date(a.scheduledAt).getTime() : Number.MAX_SAFE_INTEGER;
    const bt = b.scheduledAt ? new Date(b.scheduledAt).getTime() : Number.MAX_SAFE_INTEGER;
    return at - bt || a.round - b.round || a.position - b.position;
  }), [matches]);
  if (loading) return <div className="space-y-3">{Array.from({ length: 4 }).map((_, index) => <SkeletonBlock key={index} className="h-16" />)}</div>;
  if (!ordered.length) return <EmptyState icon={CalendarClock} title="No matches scheduled" description="The schedule fills in when the organizer publishes the bracket." />;
  const groups = new Map<string, MatchView[]>();
  for (const match of ordered) {
    const key = match.scheduledAt ? new Date(match.scheduledAt).toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" }) : "Unscheduled";
    groups.set(key, [...(groups.get(key) ?? []), match]);
  }
  return (
    <div className="space-y-8">
      {Array.from(groups.entries()).map(([day, rows]) => (
        <div key={day}>
          <p className="mb-3 font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-white/40">{day}</p>
          <div className="space-y-2">
            {rows.map(match => <MatchCard key={match.id} match={{ ...match, tournament: { id: tournament.id, name: tournament.name, game: tournament.game } }} />)}
          </div>
        </div>
      ))}
    </div>
  );
}

function StandingsTab({ tournamentId, myTeamId, active }: { tournamentId: number; myTeamId: number | null; active: boolean }) {
  const standings = trpc.tournaments.standings.useQuery({ tournamentId }, { enabled: active });
  if (standings.isLoading || (!standings.data && !standings.isError)) return <SkeletonBlock className="h-56" />;
  if (standings.isError) return <ErrorNotice message={standings.error.message || "Standings could not be loaded."} />;
  const data = standings.data;
  const tableFormat = data.format === "round_robin" || data.format === "swiss";
  return (
    <div className="space-y-8">
      {data.placements.length > 0 && (
        <div>
          <p className="mb-3 font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-white/40">Final placements</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {data.placements.slice(0, 8).map(entry => (
              <Link key={entry.teamId} href={`/teams/${entry.teamId}`} className={cn("flex items-center gap-3 rounded-2xl border p-4 transition-colors hover:border-lime-300/40", entry.placement === 1 ? "border-lime-300/50 bg-lime-300/[0.08]" : "border-white/10 bg-white/[0.03]")}>
                <span className={cn("grid h-9 w-9 place-items-center rounded-xl font-mono text-xs font-bold", entry.placement === 1 ? "bg-lime-300 text-black" : "bg-white/10 text-white/70")}>{ordinal(entry.placement)}</span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-white">{entry.team?.name ?? `Team ${entry.teamId}`}</span>
                  <ClanTagBadge clan={entry.team?.clan} link={false} />
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}
      {tableFormat ? (
        <StandingsTable rows={data.standings} showBuchholz={data.format === "swiss"} highlightTeamId={myTeamId} />
      ) : data.placements.length === 0 ? (
        <EmptyState icon={Trophy} title="Placements are decided by the bracket" description="Elimination tournaments publish final placements once the grand final is confirmed. Follow progress in the bracket tab." />
      ) : null}
    </div>
  );
}

function RulesTab({ tournament }: { tournament: TournamentDetail }) {
  if (!tournament.rules) return <EmptyState icon={Shield} title="Rules not published" description="The organizer has not added a rulebook yet. Standard Meno Arena conduct rules apply." />;
  return (
    <Panel eyebrow="Rulebook" title="Tournament rules" className="max-w-4xl">
      <div className="whitespace-pre-line text-sm leading-7 text-white/75">{tournament.rules}</div>
    </Panel>
  );
}

function PrizeTab({ tournament, active }: { tournament: TournamentDetail; active: boolean }) {
  const breakdown = trpc.prizes.breakdown.useQuery({ tournamentId: tournament.id }, { enabled: active });
  const payouts = trpc.prizes.payouts.useQuery({ tournamentId: tournament.id }, { enabled: active });
  const prize = breakdown.data ?? tournament.prize;
  const payoutRows = payouts.data ?? tournament.payouts;
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <PrizePoolCard prize={prize} payouts={payoutRows} sponsorName={tournament.sponsorName} />
      <Panel eyebrow="Payouts" title={payoutRows.length ? "Disbursement status" : "Awaiting results"}>
        {payouts.isError && <ErrorNotice message="Payout records could not be loaded." className="mb-4" />}
        {payoutRows.length ? (
          <ul className="divide-y divide-white/[0.06]">
            {payoutRows.map(payout => (
              <li key={payout.id} className="flex items-center gap-3 py-3">
                <span className="w-10 font-mono text-xs text-white/45">{ordinal(payout.placement)}</span>
                <span className="min-w-0 flex-1 truncate text-sm text-white/85">{payout.team?.name ?? "Unassigned"}</span>
                <span className="font-mono text-sm text-white">{formatCents(payout.amountCents)}</span>
                <StatusPill status={payout.status} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm leading-6 text-white/50">Payouts are created automatically when the tournament completes, split {prize.placements.map(row => `${row.sharePercent}%`).join(" / ")} across {prize.placements.length} placements.</p>
        )}
      </Panel>
    </div>
  );
}

function StreamTab({ tournament }: { tournament: TournamentDetail }) {
  const embed = streamEmbedUrl(tournament.streamUrl);
  if (!tournament.streamUrl) return <EmptyState icon={Radio} title="No broadcast linked" description="The organizer has not attached a stream to this tournament yet." />;
  return (
    <div className="space-y-4">
      {embed ? (
        <div className="overflow-hidden rounded-3xl border border-white/10 bg-black">
          <div className="aspect-video w-full max-w-full">
            <iframe src={embed} title={`${tournament.name} stream`} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen className="h-full w-full" />
          </div>
        </div>
      ) : (
        <Panel eyebrow="Broadcast" title="Watch on the external player">
          <p className="text-sm leading-6 text-white/55">This stream host cannot be embedded here. Open it in a new tab.</p>
        </Panel>
      )}
      <a href={tournament.streamUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2.5 text-sm text-white hover:border-lime-300/40"><Play className="h-4 w-4 text-lime-300" fill="currentColor" /> Open stream <ExternalLink className="h-3.5 w-3.5 text-white/40" /></a>
    </div>
  );
}

function AnnouncementsTab({ tournament, canManage }: { tournament: TournamentDetail; canManage: boolean }) {
  const utils = trpc.useUtils();
  const list = trpc.tournaments.announcements.list.useQuery({ tournamentId: tournament.id });
  const [form, setForm] = useState({ title: "", body: "", pinned: false });
  const create = trpc.tournaments.announcements.create.useMutation({
    onSuccess: () => {
      toast.success("Announcement posted");
      setForm({ title: "", body: "", pinned: false });
      void utils.tournaments.announcements.list.invalidate({ tournamentId: tournament.id });
      void utils.tournaments.byId.invalidate({ tournamentId: tournament.id });
    },
    onError: error => toast.error("Could not post announcement", { description: error.message }),
  });
  const rows = (list.data && list.data.length ? list.data : tournament.announcements).slice().sort((a, b) => Number(b.pinned) - Number(a.pinned) || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-3">
        {list.isLoading && <SkeletonBlock className="h-24" />}
        {list.isError && <ErrorNotice message="Announcements could not be loaded." />}
        {!list.isLoading && rows.length === 0 && <EmptyState icon={Megaphone} title="No announcements yet" description="Organizer updates about schedule changes, rulings, and streams will be posted here." />}
        {rows.map(row => (
          <article key={row.id} className={cn("rounded-3xl border p-5", row.pinned ? "border-lime-300/40 bg-lime-300/[0.05]" : "border-white/10 bg-white/[0.03]")}>
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-white/40">
              {row.pinned && <span className="inline-flex items-center gap-1 text-lime-300"><Pin className="h-3 w-3" /> Pinned</span>}
              <span>{fmtDate(row.createdAt)}</span>
              {row.author?.name && <span>· {row.author.name}</span>}
            </div>
            <h3 className="mt-2 font-display text-lg font-semibold tracking-[-0.03em] text-white">{row.title}</h3>
            <p className="mt-2 whitespace-pre-line text-sm leading-6 text-white/70">{row.body}</p>
          </article>
        ))}
      </div>
      {canManage && (
        <Panel eyebrow="Organizer" title="Post an announcement" className="self-start">
          <form className="space-y-3" onSubmit={event => { event.preventDefault(); create.mutate({ tournamentId: tournament.id, title: form.title.trim(), body: form.body.trim(), pinned: form.pinned }); }}>
            <div>
              <Label htmlFor="ann-title" className="text-white/55">Title</Label>
              <Input id="ann-title" required minLength={3} maxLength={140} value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} className={fieldClass} placeholder="Schedule update" />
            </div>
            <div>
              <Label htmlFor="ann-body" className="text-white/55">Message</Label>
              <Textarea id="ann-body" required maxLength={4000} value={form.body} onChange={event => setForm({ ...form, body: event.target.value })} className={cn(fieldClass, "min-h-28")} placeholder="Round 2 starts 15 minutes late…" />
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-white/70"><input type="checkbox" checked={form.pinned} onChange={event => setForm({ ...form, pinned: event.target.checked })} className="accent-lime-300" /> Pin to the top</label>
            <Button type="submit" disabled={create.isPending || form.title.trim().length < 3 || !form.body.trim()} className="h-11 w-full rounded-xl bg-lime-300 font-semibold text-black hover:bg-lime-200">{create.isPending ? "Posting…" : "Post announcement"}</Button>
          </form>
        </Panel>
      )}
      {!canManage && tournament.status === "live" && (
        <div className="hidden rounded-3xl border border-white/10 bg-white/[0.03] p-5 text-sm leading-6 text-white/50 lg:block"><AlertTriangle className="mb-2 h-4 w-4 text-amber-200" />Rulings and schedule changes posted here are binding for all registered rosters.</div>
      )}
    </div>
  );
}
