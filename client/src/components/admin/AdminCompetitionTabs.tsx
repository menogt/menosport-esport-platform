import { useState } from "react";
import { Link } from "wouter";
import { toast } from "sonner";
import { CalendarClock, Gavel, Trash2 } from "lucide-react";
import { DISPUTE_STATUSES, FORMAT_LABELS, MATCH_STATUSES, PAYOUT_STATUSES, REGISTRATION_STATUSES, TOURNAMENT_STATUSES, formatCents, ordinal, type MatchStatus, type PayoutStatus, type RegistrationStatus, type TournamentStatus } from "@shared/arena";
import { GameThumb } from "@/components/GameThumb";
import { StatusPill } from "@/components/StatusPill";
import { EmptyState } from "@/components/site/Primitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import { AdminSection, AdminTable, ConfirmDialog, Field, FormDialog, IdChip, SelectField, Toolbar, dangerButton, formatDateTime, ghostButton, inputClass, textareaClass, toLocalInput } from "./AdminPrimitives";
import { rowsOf, type AdminDisputeRow, type AdminTournamentRow } from "./adminTypes";

/** Tournament picker shared by the matches, registrations, and payouts tabs. */
function useTournamentOptions() {
  const tournaments = trpc.admin.tournaments.list.useQuery({});
  return { options: rowsOf<AdminTournamentRow>(tournaments.data).map(item => ({ value: String(item.id), label: `${item.name} · ${item.status}` })), loading: tournaments.isLoading };
}

// ---------------------------------------------------------------------------
// Tournaments
// ---------------------------------------------------------------------------

export function AdminTournamentsTab() {
  const utils = trpc.useUtils();
  const [status, setStatus] = useState("");
  const [removeTarget, setRemoveTarget] = useState<{ id: number; label: string } | null>(null);
  const tournaments = trpc.admin.tournaments.list.useQuery({ status: (status || undefined) as TournamentStatus | undefined });
  const remove = trpc.admin.tournaments.remove.useMutation({ onSuccess: () => { toast.success("Tournament removed"); setRemoveTarget(null); void utils.admin.invalidate(); }, onError: error => toast.error("Removal failed", { description: error.message }) });

  return (
    <AdminSection title="Tournaments" description="Status changes and bracket generation live on each tournament page; this list is for oversight and removal." action={<Link href="/tournaments/new"><Button size="sm" className="bg-lime-300 text-black hover:bg-lime-200">Create tournament</Button></Link>}>
      <Toolbar><Field label="Status" className="w-52"><SelectField value={status} onChange={setStatus} options={TOURNAMENT_STATUSES} allLabel="All statuses" /></Field></Toolbar>
      <AdminTable columns={["Tournament", "Game", "Format", "Status", "Starts", "Teams", "Prize", "Entry", "Organizer", ""]} loading={tournaments.isLoading} error={tournaments.error?.message} empty={!tournaments.data?.length} minWidth={1100}>
        {rowsOf<AdminTournamentRow>(tournaments.data).map(item => (
          <tr key={item.id}>
            <td><Link href={`/tournaments/${item.id}`} className="text-white hover:text-lime-300">{item.name}</Link> <IdChip>#{item.id}</IdChip></td>
            <td><span className="inline-flex items-center gap-2"><GameThumb game={item.game} />{item.game}</span></td>
            <td>{FORMAT_LABELS[item.format as keyof typeof FORMAT_LABELS] ?? item.format}</td>
            <td><StatusPill status={item.status} /></td>
            <td className="whitespace-nowrap">{formatDateTime(item.startsAt)}</td>
            <td className="font-mono">{item.registeredCount} / {item.maxTeams}</td>
            <td className="font-mono">{formatCents(Number(item.prizePoolCents ?? 0))}</td>
            <td className="font-mono">{item.entryFeeCents ? formatCents(Number(item.entryFeeCents)) : "Free"}</td>
            <td>{item.creator.name}</td>
            <td className="text-right"><Button size="sm" variant="outline" onClick={() => setRemoveTarget({ id: item.id, label: item.name })} className={dangerButton}><Trash2 className="h-3.5 w-3.5" /></Button></td>
          </tr>
        ))}
      </AdminTable>
      <ConfirmDialog open={Boolean(removeTarget)} onOpenChange={open => !open && setRemoveTarget(null)} title="Remove this tournament?" description={`${removeTarget?.label ?? "This tournament"} will be deleted with its registrations, matches, reports, disputes, and payouts.`} confirmLabel="Remove tournament" destructive pending={remove.isPending} onConfirm={() => removeTarget && remove.mutate({ tournamentId: removeTarget.id })} />
    </AdminSection>
  );
}

// ---------------------------------------------------------------------------
// Matches
// ---------------------------------------------------------------------------

export function AdminMatchesTab() {
  const utils = trpc.useUtils();
  const { options: tournamentOptions } = useTournamentOptions();
  const [tournamentId, setTournamentId] = useState("");
  const [status, setStatus] = useState("");
  const [scheduleTarget, setScheduleTarget] = useState<{ id: number; label: string; scheduledAt: string; streamUrl: string } | null>(null);
  const matches = trpc.admin.matches.list.useQuery({ tournamentId: tournamentId ? Number(tournamentId) : undefined, status: (status || undefined) as MatchStatus | undefined });
  const setMatchStatus = trpc.admin.matches.setStatus.useMutation({ onSuccess: () => { toast.success("Match status updated"); void utils.admin.matches.list.invalidate(); }, onError: error => toast.error("Update failed", { description: error.message }) });
  const schedule = trpc.admin.matches.schedule.useMutation({ onSuccess: () => { toast.success("Schedule saved and teams notified"); setScheduleTarget(null); void utils.admin.matches.list.invalidate(); }, onError: error => toast.error("Schedule failed", { description: error.message }) });

  return (
    <AdminSection title="Matches" description="Force a status or set the schedule and stream link for any match.">
      <Toolbar>
        <Field label="Tournament" className="min-w-[260px] flex-1"><SelectField value={tournamentId} onChange={setTournamentId} options={tournamentOptions} allLabel="All tournaments" /></Field>
        <Field label="Status" className="w-52"><SelectField value={status} onChange={setStatus} options={MATCH_STATUSES} allLabel="All statuses" /></Field>
      </Toolbar>
      <AdminTable columns={["Match", "Tournament", "Round", "Score", "Status", "Scheduled", "Stream", ""]} loading={matches.isLoading} error={matches.error?.message} empty={!matches.data?.length} minWidth={1080}>
        {matches.data?.map(match => (
          <tr key={match.id}>
            <td><Link href={`/matches/${match.id}`} className="text-white hover:text-lime-300">{match.homeTeam?.name ?? "TBD"} <span className="text-white/35">vs</span> {match.awayTeam?.name ?? "TBD"}</Link> <IdChip>#{match.id}</IdChip></td>
            <td>{match.tournament ? <Link href={`/tournaments/${match.tournament.id}`} className="hover:text-lime-300">{match.tournament.name}</Link> : `#${match.tournamentId}`}</td>
            <td className="font-mono text-xs">{match.bracket.replace(/_/g, " ")} · R{match.round}</td>
            <td className="font-mono">{match.homeScore} — {match.awayScore}{match.winnerTeam && <span className="ml-2 text-[10px] uppercase text-lime-300">{match.winnerTeam.tag} won</span>}</td>
            <td><SelectField value={match.status} onChange={next => setMatchStatus.mutate({ matchId: match.id, status: next as MatchStatus })} options={MATCH_STATUSES} className="h-8 w-40" /></td>
            <td className="whitespace-nowrap">{formatDateTime(match.scheduledAt)}</td>
            <td>{match.streamUrl ? <a href={match.streamUrl} target="_blank" rel="noreferrer" className="text-lime-300 hover:underline">Link</a> : "—"}</td>
            <td className="text-right"><Button size="sm" variant="outline" onClick={() => setScheduleTarget({ id: match.id, label: `${match.homeTeam?.name ?? "TBD"} vs ${match.awayTeam?.name ?? "TBD"}`, scheduledAt: toLocalInput(match.scheduledAt), streamUrl: match.streamUrl ?? "" })} className={ghostButton}><CalendarClock className="mr-1.5 h-3.5 w-3.5" />Schedule</Button></td>
          </tr>
        ))}
      </AdminTable>
      <FormDialog open={Boolean(scheduleTarget)} onOpenChange={open => !open && setScheduleTarget(null)} title="Schedule match" description={scheduleTarget?.label} submitLabel="Save schedule" pending={schedule.isPending} onSubmit={() => scheduleTarget && schedule.mutate({ matchId: scheduleTarget.id, scheduledAt: scheduleTarget.scheduledAt ? new Date(scheduleTarget.scheduledAt) : null, streamUrl: scheduleTarget.streamUrl.trim() })}>
        <Field label="Scheduled at" hint="Leave empty to clear the time."><Input type="datetime-local" value={scheduleTarget?.scheduledAt ?? ""} onChange={event => setScheduleTarget(prev => prev && { ...prev, scheduledAt: event.target.value })} className={inputClass} /></Field>
        <Field label="Stream URL" hint="Empty removes the link."><Input type="url" value={scheduleTarget?.streamUrl ?? ""} onChange={event => setScheduleTarget(prev => prev && { ...prev, streamUrl: event.target.value })} placeholder="https://twitch.tv/…" className={inputClass} /></Field>
      </FormDialog>
    </AdminSection>
  );
}

// ---------------------------------------------------------------------------
// Registrations
// ---------------------------------------------------------------------------

export function AdminRegistrationsTab() {
  const utils = trpc.useUtils();
  const { options: tournamentOptions } = useTournamentOptions();
  const [tournamentId, setTournamentId] = useState("");
  const registrations = trpc.admin.registrations.list.useQuery({ tournamentId: tournamentId ? Number(tournamentId) : undefined });
  const setStatus = trpc.admin.registrations.setStatus.useMutation({ onSuccess: () => { toast.success("Registration updated and team notified"); void utils.admin.registrations.list.invalidate(); }, onError: error => toast.error("Update failed", { description: error.message }) });

  return (
    <AdminSection title="Registrations" description="Confirm, check in, or withdraw a team entry on its behalf.">
      <Toolbar><Field label="Tournament" className="min-w-[260px] flex-1"><SelectField value={tournamentId} onChange={setTournamentId} options={tournamentOptions} allLabel="All tournaments" /></Field></Toolbar>
      <AdminTable columns={["Team", "Tournament", "Status", "Seed", "Checked in", "Registered by", "Created"]} loading={registrations.isLoading} error={registrations.error?.message} empty={!registrations.data?.length} minWidth={980}>
        {registrations.data?.map(reg => (
          <tr key={reg.id}>
            <td>{reg.team ? <Link href={`/teams/${reg.team.id}`} className="text-white hover:text-lime-300"><span className="font-mono text-xs text-white/50">{reg.team.tag}</span> {reg.team.name}</Link> : `#${reg.teamId}`} <IdChip>#{reg.id}</IdChip></td>
            <td>{reg.tournament ? <Link href={`/tournaments/${reg.tournament.id}`} className="hover:text-lime-300">{reg.tournament.name}</Link> : `#${reg.tournamentId}`}</td>
            <td><SelectField value={reg.status} onChange={next => setStatus.mutate({ registrationId: reg.id, status: next as RegistrationStatus })} options={REGISTRATION_STATUSES} className="h-8 w-40" /></td>
            <td className="font-mono">{reg.seed ?? "—"}</td>
            <td className="whitespace-nowrap">{formatDateTime(reg.checkedInAt)}</td>
            <td>{reg.registeredByUser.name}</td>
            <td className="whitespace-nowrap">{formatDateTime(reg.createdAt)}</td>
          </tr>
        ))}
      </AdminTable>
    </AdminSection>
  );
}

// ---------------------------------------------------------------------------
// Disputes
// ---------------------------------------------------------------------------

export function AdminDisputesTab() {
  const utils = trpc.useUtils();
  const [status, setStatus] = useState("open");
  const [target, setTarget] = useState<{ id: number; label: string; teams: Array<{ id: number; name: string }>; winnerTeamId: string; decision: string } | null>(null);
  const disputes = trpc.admin.disputes.list.useQuery({ status: (status || undefined) as (typeof DISPUTE_STATUSES)[number] | undefined });
  const resolve = trpc.matches.disputes.resolve.useMutation({
    onSuccess: () => { toast.success("Dispute resolved and both teams notified"); setTarget(null); void utils.admin.invalidate(); void utils.matches.invalidate(); },
    onError: error => toast.error("Resolution failed", { description: error.message }),
  });

  return (
    <AdminSection title="Disputes" description="Rule on contested results. Resolving a dispute finalises the match for the chosen winner.">
      <Toolbar><Field label="Status" className="w-52"><SelectField value={status} onChange={setStatus} options={DISPUTE_STATUSES} allLabel="All disputes" /></Field></Toolbar>
      {disputes.data && !disputes.data.length && !disputes.isLoading ? <EmptyState icon={Gavel} title="No disputes in this state" description="Contested match reports land here for a ruling." /> : (
        <AdminTable columns={["Match", "Tournament", "Reason", "Opened by", "Status", "Ruling", "Opened", ""]} loading={disputes.isLoading} error={disputes.error?.message} empty={!disputes.data?.length} minWidth={1100}>
          {rowsOf<AdminDisputeRow>(disputes.data).map(dispute => (
            <tr key={dispute.id}>
              <td>{dispute.match ? <Link href={`/matches/${dispute.match.id}`} className="text-white hover:text-lime-300">{dispute.match.homeTeam?.name ?? "TBD"} <span className="text-white/35">vs</span> {dispute.match.awayTeam?.name ?? "TBD"}</Link> : `#${dispute.matchId}`}<span className="ml-2"><IdChip>#{dispute.id}</IdChip></span>{dispute.match && <span className="block font-mono text-[10px] text-white/40">{dispute.match.homeScore} — {dispute.match.awayScore} · {dispute.match.status}</span>}</td>
              <td>{dispute.match?.tournament?.name ?? "—"}</td>
              <td className="max-w-[280px] whitespace-normal text-xs leading-5 text-white/60">{dispute.reason}</td>
              <td>{dispute.openedByUser.name}</td>
              <td><StatusPill status={dispute.status} /></td>
              <td className="max-w-[240px] whitespace-normal text-xs leading-5 text-white/60">{dispute.adminDecision ? <>{dispute.adminDecision}{dispute.resolvedByUser && <span className="block text-[10px] text-white/35">by {dispute.resolvedByUser.name}</span>}</> : "—"}</td>
              <td className="whitespace-nowrap">{formatDateTime(dispute.createdAt)}</td>
              <td className="text-right">{dispute.status !== "resolved" && dispute.match && <Button size="sm" onClick={() => setTarget({ id: dispute.id, label: `${dispute.match!.homeTeam?.name ?? "TBD"} vs ${dispute.match!.awayTeam?.name ?? "TBD"}`, teams: [dispute.match!.homeTeam, dispute.match!.awayTeam].filter((team): team is NonNullable<typeof team> => Boolean(team)).map(team => ({ id: team.id, name: team.name })), winnerTeamId: "", decision: "" })} className="bg-lime-300 text-black hover:bg-lime-200"><Gavel className="mr-1.5 h-3.5 w-3.5" />Resolve</Button>}</td>
            </tr>
          ))}
        </AdminTable>
      )}
      <FormDialog open={Boolean(target)} onOpenChange={open => !open && setTarget(null)} title="Resolve dispute" description={target?.label} submitLabel="Record ruling" pending={resolve.isPending} onSubmit={() => {
        if (!target) return;
        if (!target.winnerTeamId) { toast.error("Choose the winning team."); return; }
        if (target.decision.trim().length < 10) { toast.error("Write at least 10 characters explaining the ruling."); return; }
        resolve.mutate({ disputeId: target.id, winnerTeamId: Number(target.winnerTeamId), adminDecision: target.decision.trim() });
      }}>
        <Field label="Winner" className="sm:col-span-2"><SelectField value={target?.winnerTeamId ?? ""} onChange={next => setTarget(prev => prev && { ...prev, winnerTeamId: next })} options={(target?.teams ?? []).map(team => ({ value: String(team.id), label: team.name }))} placeholder="Select the winning team" /></Field>
        <Field label="Admin decision" className="sm:col-span-2" hint="Sent to both teams as the official ruling (10–2000 characters)."><Textarea value={target?.decision ?? ""} onChange={event => setTarget(prev => prev && { ...prev, decision: event.target.value })} className={textareaClass} placeholder="Explain what evidence was reviewed and why this team wins." /></Field>
      </FormDialog>
    </AdminSection>
  );
}

// ---------------------------------------------------------------------------
// Prize payouts
// ---------------------------------------------------------------------------

export function AdminPayoutsTab() {
  const utils = trpc.useUtils();
  const { options: tournamentOptions, loading } = useTournamentOptions();
  const [tournamentId, setTournamentId] = useState("");
  const payouts = trpc.prizes.payouts.useQuery({ tournamentId: Number(tournamentId) }, { enabled: Boolean(tournamentId) });
  const setPayoutStatus = trpc.prizes.setPayoutStatus.useMutation({ onSuccess: () => { toast.success("Payout status updated and team notified"); void utils.prizes.payouts.invalidate(); }, onError: error => toast.error("Update failed", { description: error.message }) });

  return (
    <AdminSection title="Prize payouts" description="Payout rows are created when a tournament completes. Move each one from pending to processing to paid.">
      <Toolbar><Field label="Tournament" className="min-w-[280px] flex-1"><SelectField value={tournamentId} onChange={setTournamentId} options={tournamentOptions} placeholder={loading ? "Loading tournaments…" : "Choose a tournament"} /></Field></Toolbar>
      {!tournamentId ? <EmptyState title="Pick a tournament" description="Select a tournament above to see its prize placements and payout status." /> : (
        <AdminTable columns={["Placement", "Team", "Share", "Amount", "Status", "Paid at", "Updated"]} loading={payouts.isLoading} error={payouts.error?.message} empty={!payouts.data?.length} minWidth={760}>
          {payouts.data?.map(payout => (
            <tr key={payout.id}>
              <td className="font-mono">{ordinal(payout.placement)}</td>
              <td>{payout.team ? <Link href={`/teams/${payout.team.id}`} className="text-white hover:text-lime-300"><span className="font-mono text-xs text-white/50">{payout.team.tag}</span> {payout.team.name}</Link> : <span className="text-white/35">Unassigned</span>}</td>
              <td className="font-mono">{payout.sharePercent}%</td>
              <td className="font-mono text-white">{formatCents(payout.amountCents)}</td>
              <td><SelectField value={payout.status} onChange={next => setPayoutStatus.mutate({ payoutId: payout.id, status: next as PayoutStatus })} options={PAYOUT_STATUSES} className="h-8 w-36" /></td>
              <td className="whitespace-nowrap">{formatDateTime(payout.paidAt)}</td>
              <td className="whitespace-nowrap">{formatDateTime(payout.updatedAt)}</td>
            </tr>
          ))}
        </AdminTable>
      )}
    </AdminSection>
  );
}
