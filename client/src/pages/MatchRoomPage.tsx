import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "wouter";
import { toast } from "sonner";
import type { inferRouterOutputs } from "@trpc/server";
import { AlertTriangle, ArrowLeft, CalendarClock, Check, ExternalLink, Flag, ImageIcon, Play, Radio, ShieldCheck, Swords, Upload } from "lucide-react";
import { FORMAT_LABELS, MATCH_STATUS_LABELS } from "@shared/arena";
import { findGame } from "@shared/games";
import type { AppRouter } from "../../../server/routers";
import { useAuth } from "@/_core/hooks/useAuth";
import PublicLayout from "@/components/site/PublicLayout";
import { EmptyState, ErrorNotice, Panel, SkeletonBlock } from "@/components/site/Primitives";
import { TeamAvatar } from "@/components/cards/TeamCard";
import { ClanTagBadge } from "@/components/ClanTagBadge";
import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useRealtimeTables } from "@/hooks/useRealtimeTables";
import { useUpload } from "@/hooks/useUpload";
import { streamEmbedUrl } from "@/lib/streamEmbed";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { ClashStage } from "@/components/arena/ClashStage";
import { celebrate } from "@/fx/moments";
import { fx } from "@/fx/particles";

type Outputs = inferRouterOutputs<AppRouter>;
type MatchDetail = Outputs["matches"]["byId"];
type Report = MatchDetail["reports"][number];
type Dispute = MatchDetail["disputes"][number];

const fieldClass = "mt-2 border-white/10 bg-white/[0.04] text-white placeholder:text-white/65";
const fmt = (value: Date | string | null | undefined) => (value ? new Date(value).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "TBD");

function toLocalInput(value: Date | string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function MatchRoomPage() {
  const params = useParams<{ id: string }>();
  const matchId = Number(params.id);
  if (!Number.isInteger(matchId) || matchId <= 0) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-3xl px-4 py-24 sm:px-6">
          <EmptyState icon={Swords} title="That match link is not valid" description="Match rooms use a numeric id, e.g. /matches/301." action={<Button asChild className="bg-brand-300 text-ink hover:bg-brand-200"><Link href="/tournaments">Browse tournaments</Link></Button>} />
        </div>
      </PublicLayout>
    );
  }
  return <MatchRoom matchId={matchId} />;
}

function MatchRoom({ matchId }: { matchId: number }) {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const utils = trpc.useUtils();
  const query = trpc.matches.byId.useQuery({ matchId });
  const [disputeOpen, setDisputeOpen] = useState(false);

  const refresh = () => {
    void utils.matches.byId.invalidate({ matchId });
    if (query.data) {
      void utils.matches.byTournament.invalidate({ tournamentId: query.data.tournamentId });
      void utils.tournaments.byId.invalidate({ tournamentId: query.data.tournamentId });
    }
  };

  useRealtimeTables(
    [
      { table: "matches", filter: `id=eq.${matchId}` },
      { table: "match_reports", filter: `match_id=eq.${matchId}` },
      { table: "disputes", filter: `match_id=eq.${matchId}` },
    ],
    refresh,
  );

  // Both captains see the outcome the moment it is final, whoever confirmed it.
  const data = query.data;
  const lastStatus = useRef(data?.status);
  useEffect(() => {
    if (!data) return;
    const justFinished = lastStatus.current !== undefined && lastStatus.current !== "completed" && data.status === "completed";
    lastStatus.current = data.status;
    const mine = data.viewer?.myTeamId;
    if (!justFinished || mine == null || data.winnerTeamId == null) return;
    const [us, them] = mine === data.homeTeam?.id ? [data.homeScore, data.awayScore] : [data.awayScore, data.homeScore];
    const opponent = (mine === data.homeTeam?.id ? data.awayTeam : data.homeTeam)?.name ?? "your opponent";
    if (data.winnerTeamId === mine) celebrate({ tone: "win", title: "Victory", detail: `${us} to ${them} against ${opponent}. You move up the bracket.` });
    else celebrate({ tone: "loss", title: "Defeat", detail: `${us} to ${them} against ${opponent}.` });
  }, [data]);

  if (query.isLoading) {
    return (
      <PublicLayout>
        <div className="page-shell space-y-6 py-10 ">
          <SkeletonBlock className="h-8 w-1/3" />
          <SkeletonBlock className="h-48" />
          <div className="grid gap-6 lg:grid-cols-[1fr_0.7fr]"><SkeletonBlock className="h-72" /><SkeletonBlock className="h-72" /></div>
        </div>
      </PublicLayout>
    );
  }
  if (query.isError || !query.data) {
    const notFound = query.error ? query.error.data?.code === "NOT_FOUND" : true;
    return (
      <PublicLayout>
        <div className="mx-auto max-w-3xl px-4 py-24 sm:px-6">
          {notFound ? (
            <EmptyState icon={Swords} title="Match not found" description={`No match exists for #${matchId}.`} action={<Button asChild className="bg-brand-300 text-ink hover:bg-brand-200"><Link href="/tournaments">Browse tournaments</Link></Button>} />
          ) : (
            <ErrorNotice message={query.error?.message || "The match room could not be loaded."} />
          )}
        </div>
      </PublicLayout>
    );
  }

  const match = query.data;
  const viewer = match.viewer;
  const game = findGame(match.tournament.game);
  const teamName = (teamId: number | null) => (teamId === match.homeTeam?.id ? match.homeTeam?.name : teamId === match.awayTeam?.id ? match.awayTeam?.name : null) ?? (teamId ? `Team ${teamId}` : "TBD");
  const streamUrl = match.streamUrl ?? match.tournament.streamUrl;
  const played = match.status !== "upcoming";
  const canDispute = Boolean(viewer && (viewer.myTeamId !== null || viewer.canManage)) && match.status !== "completed" && match.status !== "disputed";
  const openDisputes = match.disputes.filter(dispute => dispute.status !== "resolved");

  return (
    <PublicLayout>
      <div className="page-shell space-y-8 py-8 text-white ">
        <Link href={`/tournaments/${match.tournamentId}#bracket`} className="inline-flex items-center gap-2 text-xs text-white/70 hover:text-white"><ArrowLeft className="h-3.5 w-3.5" /> Back to bracket</Link>

        <header className="flex flex-col justify-between gap-5 border-b border-white/[0.08] pb-7 sm:flex-row sm:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill status={match.status} />
              <span className="text-sm text-white/80">{game?.name ?? match.tournament.game}</span>
            </div>
            <h1 className="mt-4 text-4xl font-extrabold leading-[0.95] md:text-6xl">
              {match.homeTeam?.name ?? "TBD"} <span className="text-white/65">vs</span> {match.awayTeam?.name ?? "TBD"}
            </h1>
            <p className="mt-3 text-sm text-white/70">
              <Link href={`/tournaments/${match.tournamentId}`} className="text-white/70 hover:text-brand-300">{match.tournament.name}</Link>, {match.roundLabel}, best of {match.bestOf}, {FORMAT_LABELS[match.tournament.format].toLowerCase()}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {streamUrl && <Button asChild variant="outline" className="border-white/10 bg-white/[0.04] text-white/75 hover:bg-white/[0.08]"><a href={streamUrl} target="_blank" rel="noreferrer"><Play className="mr-2 h-4 w-4" fill="currentColor" /> Watch</a></Button>}
            {canDispute && <Button onClick={() => setDisputeOpen(true)} variant="outline" className="border-red-300/20 bg-red-300/[0.05] text-red-200 hover:bg-red-300/10"><Flag className="mr-2 h-4 w-4" /> Open dispute</Button>}
          </div>
        </header>

        <section className={cn("overflow-hidden rounded-3xl bg-arena-panel", match.status === "disputed" && "outline-2 outline-red-300")}>
          <ClashStage home={match.homeTeam} away={match.awayTeam} homeScore={match.homeScore} awayScore={match.awayScore} winnerTeamId={match.status === "completed" ? match.winnerTeamId : null} played={played} live={match.status === "live"} center={played ? null : "vs"} className="rounded-none" />
          <div className="grid items-center gap-5 p-5 sm:grid-cols-[1fr_auto_1fr] sm:px-7">
            <TeamScore team={match.homeTeam} winner={match.winnerTeamId !== null && match.winnerTeamId === match.homeTeam?.id} mine={viewer?.myTeamId != null && viewer.myTeamId === match.homeTeam?.id} />
            <div className="order-first text-center sm:order-none">
              <p className={cn("text-sm font-semibold", match.status === "live" ? "live-tag" : "text-white")}>{MATCH_STATUS_LABELS[match.status]}</p>
              <p className="mt-1 flex items-center justify-center gap-1.5 text-sm text-white/70"><CalendarClock className="h-3.5 w-3.5" /> {fmt(match.scheduledAt)}</p>
            </div>
            <TeamScore team={match.awayTeam} winner={match.winnerTeamId !== null && match.winnerTeamId === match.awayTeam?.id} mine={viewer?.myTeamId != null && viewer.myTeamId === match.awayTeam?.id} align="right" />
          </div>
        </section>

        {openDisputes.length > 0 && (
          <div className="flex items-start gap-3 rounded-2xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-100">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>This match is under dispute. An admin will review the evidence and publish a ruling. Results cannot be reported until then.</span>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.7fr)]">
          <div className="space-y-6">
            <ResultPanel match={match} signedIn={isAuthenticated} authLoading={authLoading} onChanged={refresh} onDispute={() => setDisputeOpen(true)} />
            <ReportsTimeline reports={match.reports} teamName={teamName} />
            {match.disputes.length > 0 && <DisputesList disputes={match.disputes} teamName={teamName} />}
          </div>
          <div className="space-y-6">
            {viewer?.canManage && <ManagerPanel match={match} onChanged={refresh} />}
            <StreamPanel url={streamUrl} title={`${match.homeTeam?.name ?? "TBD"} vs ${match.awayTeam?.name ?? "TBD"}`} live={match.status === "live"} />
            <Panel eyebrow="Match protocol" title="How results are confirmed">
              <ol className="space-y-3 text-sm text-white/70">
                {["Either roster reports the final series score with a scoreboard screenshot.", "The opponent confirms the report, or submits a matching score, and the bracket advances.", "Disagreements open a dispute for an admin ruling; the match freezes until resolved."].map((step, index) => (
                  <li key={step} className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-white/15 text-xs text-white/70">{index + 1}</span><span className="leading-6">{step}</span></li>
                ))}
              </ol>
            </Panel>
          </div>
        </div>
      </div>

      <DisputeDialog open={disputeOpen} onOpenChange={setDisputeOpen} matchId={match.id} onOpened={() => { setDisputeOpen(false); refresh(); }} />
    </PublicLayout>
  );
}

// ---------------------------------------------------------------------------

function TeamScore({ team, winner, mine, align = "left" }: { team: MatchDetail["homeTeam"]; winner: boolean; mine: boolean; align?: "left" | "right" }) {
  return (
    <div className={cn("flex min-w-0 items-center gap-4", align === "right" && "sm:flex-row-reverse sm:text-right")}>
      <TeamAvatar team={team ?? { name: "TBD", tag: "?" }} size="md" className={cn(winner && "border-brand-300/60 bg-brand-300 text-ink")} />
      <div className="min-w-0">
        <div className={cn("flex flex-wrap items-center gap-x-2 gap-y-1", align === "right" && "sm:flex-row-reverse")}>
          {team ? <Link href={`/teams/${team.id}`} className="font-display text-2xl font-bold leading-tight text-white hover:text-brand-300">{team.name}</Link> : <span className="font-display text-xl text-white/65">TBD</span>}
          {team?.clan && <ClanTagBadge clan={team.clan} />}
        </div>
        <p className="mt-1 text-xs text-white/70">{team?.tag ?? "—"}{team ? `, ${team.wins}–${team.losses}` : ""}{mine ? ", your team" : ""}{winner ? ", winner" : ""}</p>
      </div>
    </div>
  );
}

function ResultPanel({ match, signedIn, authLoading, onChanged, onDispute }: { match: MatchDetail; signedIn: boolean; authLoading: boolean; onChanged: () => void; onDispute: () => void }) {
  const viewer = match.viewer;
  const [form, setForm] = useState({ scoreFor: "", scoreAgainst: "", notes: "" });
  const [screenshotUrl, setScreenshotUrl] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const upload = useUpload("match-proof");

  const report = trpc.matches.report.useMutation({
    onSuccess: () => { fx.fromPress(); toast.success("Result submitted", { description: "The opponent can now confirm the series." }); setForm({ scoreFor: "", scoreAgainst: "", notes: "" }); setScreenshotUrl(null); onChanged(); },
    onError: error => toast.error("Report failed", { description: error.message }),
  });
  const confirm = trpc.matches.confirm.useMutation({
    onSuccess: () => { toast.success("Result confirmed", { description: "The bracket has advanced." }); onChanged(); },
    onError: error => toast.error("Confirmation failed", { description: error.message }),
  });

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const url = await upload.upload(file);
      setScreenshotUrl(url);
      toast.success("Screenshot attached");
    } catch (caught) {
      toast.error("Upload failed", { description: caught instanceof Error ? caught.message : "Try a smaller image." });
    }
  };

  if (authLoading) return <SkeletonBlock className="h-48" />;

  if (!signedIn) {
    return (
      <Panel eyebrow="Result reporting" title="Sign in to report a result">
        <p className="text-sm leading-6 text-white/65">Roster members of either team can submit and confirm series scores. Spectators can follow the score above in realtime.</p>
        <Button asChild className="mt-4 h-11 rounded-xl bg-brand-300 font-semibold text-ink hover:bg-brand-200"><Link href="/login">Sign in</Link></Button>
      </Panel>
    );
  }

  if (!viewer || (viewer.myTeamId === null && !viewer.canManage)) {
    return (
      <Panel eyebrow="Result reporting" title="Spectating">
        <p className="text-sm leading-6 text-white/65">You are not on either roster for this match. Scores and confirmations from the two teams appear below as they happen.</p>
      </Panel>
    );
  }

  const myTeam = viewer.myTeamId === match.homeTeam?.id ? match.homeTeam : viewer.myTeamId === match.awayTeam?.id ? match.awayTeam : null;
  const opponent = myTeam ? (myTeam.id === match.homeTeam?.id ? match.awayTeam : match.homeTeam) : null;
  const pending = viewer.pendingReport;

  if (match.status === "completed") {
    return (
      <Panel eyebrow="Result reporting" title="Series complete">
        <p className="inline-flex items-center gap-2 text-sm text-white/70"><Check className="h-4 w-4 text-brand-300" /> Final score {match.homeScore}–{match.awayScore}. {match.winnerTeamId ? `${match.winnerTeamId === match.homeTeam?.id ? match.homeTeam?.name : match.awayTeam?.name} advances.` : ""}</p>
      </Panel>
    );
  }
  if (match.status === "disputed") {
    return (
      <Panel eyebrow="Result reporting" title="Frozen pending admin ruling">
        <p className="text-sm leading-6 text-white/65">Reporting is locked while the dispute is reviewed. You will be notified when a decision is published.</p>
      </Panel>
    );
  }
  if (!match.homeTeam || !match.awayTeam) {
    return (
      <Panel eyebrow="Result reporting" title="Waiting for the opponent">
        <p className="text-sm leading-6 text-white/65">The other side of this match has not been decided yet. Reporting opens once both teams are seated.</p>
      </Panel>
    );
  }
  if (viewer.myTeamId === null) {
    return (
      <Panel eyebrow="Result reporting" title="Organizer view">
        <p className="text-sm leading-6 text-white/65">Only roster members report scores. Use the manager controls to schedule or start the match, and resolve disputes from the admin console.</p>
      </Panel>
    );
  }

  return (
    <div className="space-y-6">
      {pending && (
        <Panel eyebrow="Opponent report" title={`${teamLabel(pending.teamId, match)} reported ${pending.scoreFor}–${pending.scoreAgainst}`} className="border-orange-300/30 bg-orange-300/[0.05]">
          <p className="text-sm leading-6 text-white/70">From your side that is <strong className="text-white">{pending.scoreAgainst}–{pending.scoreFor}</strong> for {myTeam?.name ?? "your team"}. Confirm if it matches, or submit your own score below; a mismatch opens a dispute.</p>
          {pending.screenshotUrl && <a href={pending.screenshotUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 text-xs text-brand-300 hover:underline"><ImageIcon className="h-3.5 w-3.5" /> View scoreboard screenshot <ExternalLink className="h-3 w-3" /></a>}
          {pending.notes && <p className="mt-2 text-xs italic text-white/70">“{pending.notes}”</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            {viewer.canConfirm && <Button disabled={confirm.isPending} onClick={() => confirm.mutate({ matchId: match.id })} className="h-11 rounded-xl bg-brand-300 px-5 font-semibold text-ink hover:bg-brand-200"><Check className="mr-2 h-4 w-4" />{confirm.isPending ? "Confirming…" : "Confirm result"}</Button>}
            <Button variant="outline" onClick={onDispute} className="h-11 rounded-xl border-red-300/20 bg-red-300/[0.05] text-red-200 hover:bg-red-300/10"><Flag className="mr-2 h-4 w-4" /> Dispute</Button>
          </div>
        </Panel>
      )}

      {viewer.canReport ? (
        <Panel eyebrow="Result reporting" title={`Report for ${myTeam?.name ?? "your team"}`}>
          <form
            className="space-y-4"
            onSubmit={event => {
              event.preventDefault();
              const scoreFor = Number(form.scoreFor);
              const scoreAgainst = Number(form.scoreAgainst);
              if (!Number.isInteger(scoreFor) || !Number.isInteger(scoreAgainst)) return toast.error("Enter whole-number scores.");
              if (scoreFor === scoreAgainst) return toast.error("A series cannot end in a tie.");
              report.mutate({ matchId: match.id, teamId: viewer.myTeamId!, scoreFor, scoreAgainst, screenshotUrl: screenshotUrl ?? undefined, notes: form.notes.trim() || undefined });
            }}
          >
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="score-for" className="text-white/65">{myTeam?.tag ?? "Your"} score</Label>
                <Input id="score-for" required type="number" min="0" max="99" inputMode="numeric" value={form.scoreFor} onChange={event => setForm({ ...form, scoreFor: event.target.value })} className={fieldClass} placeholder="2" />
              </div>
              <div>
                <Label htmlFor="score-against" className="text-white/65">{opponent?.tag ?? "Opponent"} score</Label>
                <Input id="score-against" required type="number" min="0" max="99" inputMode="numeric" value={form.scoreAgainst} onChange={event => setForm({ ...form, scoreAgainst: event.target.value })} className={fieldClass} placeholder="1" />
              </div>
            </div>
            <div>
              <Label className="text-white/65">Scoreboard screenshot</Label>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={event => { void handleFile(event.target.files?.[0]); event.target.value = ""; }} />
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <Button type="button" variant="outline" disabled={upload.isUploading} onClick={() => fileRef.current?.click()} className="border-white/15 bg-white/[0.04] text-white hover:bg-white/[0.08]"><Upload className="mr-2 h-4 w-4" />{upload.isUploading ? "Uploading…" : screenshotUrl ? "Replace screenshot" : "Upload screenshot"}</Button>
                {screenshotUrl && <a href={screenshotUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs text-brand-300 hover:underline"><ImageIcon className="h-3.5 w-3.5" /> Attached <ExternalLink className="h-3 w-3" /></a>}
                {upload.error && <span className="text-xs text-red-300">{upload.error}</span>}
              </div>
              <p className="mt-2 text-xs text-white/65">PNG or JPG up to 6 MB. Evidence speeds up confirmation and any dispute ruling.</p>
            </div>
            <div>
              <Label htmlFor="report-notes" className="text-white/65">Notes (optional)</Label>
              <Textarea id="report-notes" maxLength={2000} value={form.notes} onChange={event => setForm({ ...form, notes: event.target.value })} className={cn(fieldClass, "min-h-20")} placeholder="Map order, pauses, anything the opponent should know." />
            </div>
            <Button type="submit" disabled={report.isPending || upload.isUploading} className="h-11 w-full rounded-xl bg-brand-300 font-semibold text-ink hover:bg-brand-200">{report.isPending ? "Submitting…" : pending ? "Submit our score instead" : "Submit result"}</Button>
          </form>
        </Panel>
      ) : !pending ? (
        <Panel eyebrow="Result reporting" title="Waiting for the opponent">
          <p className="inline-flex items-center gap-2 text-sm leading-6 text-white/65"><ShieldCheck className="h-4 w-4 text-brand-300" /> Your report is in. The bracket advances as soon as {opponent?.name ?? "the opponent"} confirms it.</p>
        </Panel>
      ) : null}
    </div>
  );
}

function teamLabel(teamId: number | null, match: MatchDetail): string {
  if (teamId !== null && teamId === match.homeTeam?.id) return match.homeTeam.name;
  if (teamId !== null && teamId === match.awayTeam?.id) return match.awayTeam.name;
  return teamId ? `Team ${teamId}` : "Unknown team";
}

function ReportsTimeline({ reports, teamName }: { reports: Report[]; teamName: (teamId: number | null) => string }) {
  return (
    <Panel eyebrow="Reports" title={reports.length ? `${reports.length} report${reports.length === 1 ? "" : "s"}` : "No reports yet"}>
      {reports.length === 0 ? (
        <p className="text-sm leading-6 text-white/70">Score reports from both rosters will appear here with their confirmation status.</p>
      ) : (
        <ul className="divide-y divide-white/[0.06]">
          {[...reports].reverse().map(row => (
            <li key={row.id} className="flex flex-wrap items-center gap-3 py-3">
              <span className="min-w-0 flex-1">
                <span className="block text-sm text-white/85"><strong>{teamName(row.teamId)}</strong> reported <span className="">{row.scoreFor}–{row.scoreAgainst}</span></span>
                <span className="mt-0.5 block text-xs text-white/65">{fmt(row.createdAt)}{row.confirmedAt ? `, confirmed ${fmt(row.confirmedAt)}` : ""}</span>
                {row.notes && <span className="mt-1 block text-xs italic text-white/70">“{row.notes}”</span>}
              </span>
              {row.screenshotUrl && <a href={row.screenshotUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-brand-300 hover:underline"><ImageIcon className="h-3.5 w-3.5" /> Proof</a>}
              <StatusPill status={row.status} />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function DisputesList({ disputes, teamName: _teamName }: { disputes: Dispute[]; teamName: (teamId: number | null) => string }) {
  return (
    <Panel eyebrow="Disputes" title={`${disputes.length} dispute${disputes.length === 1 ? "" : "s"}`} className="border-red-400/20">
      <ul className="space-y-3">
        {disputes.map(row => (
          <li key={row.id} className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-white/70">Opened {fmt(row.createdAt)}</span>
              <StatusPill status={row.status} />
            </div>
            <p className="mt-2 text-sm leading-6 text-white/75">{row.reason}</p>
            {row.adminDecision && (
              <div className="mt-3 rounded-xl border border-violet-300/30 bg-violet-300/10 p-3 text-sm text-violet-100">
                <p className="text-xs text-violet-200/80">Admin ruling{row.winnerTeamId ? `, ${_teamName(row.winnerTeamId)} wins` : ""}</p>
                <p className="mt-1 leading-6">{row.adminDecision}</p>
              </div>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function ManagerPanel({ match, onChanged }: { match: MatchDetail; onChanged: () => void }) {
  const [scheduledAt, setScheduledAt] = useState(() => toLocalInput(match.scheduledAt));
  const [streamUrl, setStreamUrl] = useState(match.streamUrl ?? "");
  useEffect(() => { setScheduledAt(toLocalInput(match.scheduledAt)); setStreamUrl(match.streamUrl ?? ""); }, [match.scheduledAt, match.streamUrl]);

  const setLive = trpc.matches.setLive.useMutation({
    onSuccess: () => { celebrate({ tone: "live", title: "Match is live", detail: `${match.homeTeam?.name ?? "Home"} against ${match.awayTeam?.name ?? "away"}.` }); onChanged(); },
    onError: error => toast.error("Could not start match", { description: error.message }),
  });
  const schedule = trpc.matches.schedule.useMutation({
    onSuccess: () => { toast.success("Schedule updated"); onChanged(); },
    onError: error => toast.error("Could not update schedule", { description: error.message }),
  });

  return (
    <Panel eyebrow="Organizer controls" title="Manage this match" className="border-brand-300/20">
      {match.status === "upcoming" && (
        <Button disabled={setLive.isPending || !match.homeTeam || !match.awayTeam} onClick={() => setLive.mutate({ matchId: match.id })} className="mb-5 h-11 w-full rounded-xl bg-brand-300 font-semibold text-ink hover:bg-brand-200"><Radio className="mr-2 h-4 w-4" />{setLive.isPending ? "Starting…" : "Mark as live"}</Button>
      )}
      <form
        className="space-y-3"
        onSubmit={event => {
          event.preventDefault();
          const when = new Date(scheduledAt);
          if (!scheduledAt || Number.isNaN(when.getTime())) return toast.error("Pick a valid date and time.");
          schedule.mutate({ matchId: match.id, scheduledAt: when, streamUrl: streamUrl.trim() || null });
        }}
      >
        <div>
          <Label htmlFor="sched-at" className="text-white/65">Scheduled for</Label>
          <Input id="sched-at" type="datetime-local" required value={scheduledAt} onChange={event => setScheduledAt(event.target.value)} className={fieldClass} />
        </div>
        <div>
          <Label htmlFor="sched-stream" className="text-white/65">Stream URL</Label>
          <Input id="sched-stream" type="url" value={streamUrl} onChange={event => setStreamUrl(event.target.value)} className={fieldClass} placeholder="https://twitch.tv/…" />
        </div>
        <Button type="submit" variant="outline" disabled={schedule.isPending} className="h-11 w-full rounded-xl border-white/15 bg-white/[0.04] text-white hover:bg-white/[0.08]">{schedule.isPending ? "Saving…" : "Save schedule"}</Button>
      </form>
    </Panel>
  );
}

function StreamPanel({ url, title, live }: { url: string | null; title: string; live: boolean }) {
  if (!url) return null;
  const embed = streamEmbedUrl(url);
  return (
    <Panel eyebrow="Broadcast" title={live ? "Live now" : "Stream"}>
      {embed ? (
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-black"><div className="aspect-video w-full"><iframe src={embed} title={title} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen className="h-full w-full" /></div></div>
      ) : (
        <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm text-brand-300 hover:underline"><Play className="h-4 w-4" fill="currentColor" /> Open stream <ExternalLink className="h-3.5 w-3.5" /></a>
      )}
    </Panel>
  );
}

function DisputeDialog({ open, onOpenChange, matchId, onOpened }: { open: boolean; onOpenChange: (value: boolean) => void; matchId: number; onOpened: () => void }) {
  const [reason, setReason] = useState("");
  const openDispute = trpc.matches.openDispute.useMutation({
    onSuccess: () => { toast.success("Dispute opened", { description: "An admin will review the match evidence." }); setReason(""); onOpened(); },
    onError: error => toast.error("Dispute failed", { description: error.message }),
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-white/10 bg-arena-panel text-white sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Open a match dispute</DialogTitle>
          <DialogDescription className="text-white/65">Describe the rule issue or evidence conflict. The match freezes until an admin rules.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={event => { event.preventDefault(); openDispute.mutate({ matchId, reason: reason.trim() }); }}>
          <div>
            <Label htmlFor="dispute-reason" className="text-white/65">What needs review?</Label>
            <Textarea id="dispute-reason" required minLength={10} maxLength={2000} value={reason} onChange={event => setReason(event.target.value)} className={cn(fieldClass, "min-h-32")} placeholder="Describe the evidence or rule issue…" />
            <p className="mt-1 text-xs text-white/65">{reason.trim().length}/2000, at least 10 characters</p>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={openDispute.isPending || reason.trim().length < 10} className="h-11 w-full rounded-xl bg-red-300 font-semibold text-ink hover:bg-red-200">{openDispute.isPending ? "Opening…" : "Open dispute"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
