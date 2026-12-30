import { Link } from "wouter";
import { FORMAT_LABELS, formatCents, type TournamentFormat, type TournamentStatus } from "@shared/arena";
import { findGame } from "@shared/games";
import GameHeaderBanner from "@/components/GameHeaderBanner";
import { SlotMeter } from "@/components/arena/SlotMeter";
import { StatusPill } from "@/components/StatusPill";
import { cn } from "@/lib/utils";

export type TournamentCardView = {
  id: number;
  name: string;
  game: string;
  format: TournamentFormat;
  status: TournamentStatus;
  startsAt: Date | string;
  registrationClosesAt?: Date | string | null;
  prizePoolCents: number;
  entryFeeCents: number;
  maxTeams: number;
  registeredCount?: number;
  sponsorName?: string | null;
  clanEligible?: boolean;
  bannerUrl?: string | null;
  region?: string | null;
  prizeBreakdown?: { totalCents: number } | null;
};

export function TournamentCard({ tournament, className }: { tournament: TournamentCardView; className?: string }) {
  const starts = new Date(tournament.startsAt);
  const prize = tournament.prizeBreakdown?.totalCents ?? tournament.prizePoolCents;
  return (
    <Link href={`/tournaments/${tournament.id}`} data-tilt="" className={cn("field-host group flex flex-col overflow-hidden rounded-3xl bg-arena-panel transition-colors hover:bg-arena-lift", className)}>
      <GameHeaderBanner game={tournament.game} imageUrl={tournament.bannerUrl} variant="card" className="aspect-[5/2]" />
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-3"><p className="truncate text-sm text-white/70">{findGame(tournament.game)?.name ?? tournament.game}</p><StatusPill status={tournament.status} /></div>
        <h3 className="mt-3 text-3xl font-bold leading-[0.95] text-white">{tournament.name}</h3>
        <p className="mt-2 text-sm leading-6 text-white/70">
          {starts.toLocaleDateString([], { day: "numeric", month: "short" })} at {starts.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}, {FORMAT_LABELS[tournament.format].toLowerCase()}
          {tournament.clanEligible && ", clans welcome"}
          {tournament.sponsorName && <><br />Presented by {tournament.sponsorName}</>}
        </p>
        <div className="mt-auto grid grid-cols-[minmax(0,1fr)_auto] items-end gap-6 pt-6">
          <SlotMeter taken={tournament.registeredCount ?? 0} total={tournament.maxTeams} />
          <p className="text-right text-sm text-white/70"><strong className="block font-display text-3xl font-bold leading-none text-white">{formatCents(prize)}</strong>{tournament.entryFeeCents ? `${formatCents(tournament.entryFeeCents)} entry` : "Free entry"}</p>
        </div>
      </div>
    </Link>
  );
}
