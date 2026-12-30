import { Link } from "wouter";
import { Play } from "lucide-react";
import type { MatchStatus } from "@shared/arena";
import { GameThumb } from "@/components/GameThumb";
import { ClanTagBadge } from "@/components/ClanTagBadge";
import { StatusPill } from "@/components/StatusPill";
import { cn } from "@/lib/utils";

export type MatchCardView = {
  id: number;
  status: MatchStatus;
  homeTeam: { id: number; name: string; tag: string; clan?: { id?: number; tag: string; verified?: boolean } | null } | null;
  awayTeam: { id: number; name: string; tag: string; clan?: { id?: number; tag: string; verified?: boolean } | null } | null;
  homeScore: number;
  awayScore: number;
  scheduledAt?: Date | string | null;
  roundLabel?: string | null;
  tournament?: { id: number; name: string; game: string } | null;
  game?: string | null;
  streamUrl?: string | null;
  winnerTeamId?: number | null;
};

/** Horizontal match row for live lists, schedules, and dashboards. */
export function MatchCard({ match, className, compact = false }: { match: MatchCardView; className?: string; compact?: boolean }) {
  const game = match.game ?? match.tournament?.game ?? null;
  const when = match.scheduledAt ? new Date(match.scheduledAt) : null;
  const homeWon = match.status === "completed" && match.winnerTeamId != null && match.winnerTeamId === match.homeTeam?.id;
  const awayWon = match.status === "completed" && match.winnerTeamId != null && match.winnerTeamId === match.awayTeam?.id;
  const whenText = when?.toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  if (compact) {
    const rows = [{ team: match.homeTeam, score: match.homeScore, won: homeWon }, { team: match.awayTeam, score: match.awayScore, won: awayWon }];
    return (
      <Link href={`/matches/${match.id}`} className={cn("block rounded-2xl bg-arena-panel px-4 py-3 transition-colors hover:bg-arena-lift", className)}>
        <div className="flex items-center justify-between gap-3 text-sm text-white/70">
          <span className="truncate">{[match.tournament?.name ?? game, (match.roundLabel ?? `Match #${match.id}`).toLowerCase()].filter(Boolean).join(", ")}</span>
          {match.status === "completed" ? <span className="shrink-0">Final score</span> : <StatusPill status={match.status} />}
        </div>
        <div className="mt-2 space-y-1">
          {rows.map((row, index) => (
            <div key={index} className={cn("flex items-center justify-between gap-3", row.won || match.status !== "completed" ? "text-white" : "text-white/70")}>
              <span className="truncate font-semibold">{row.team?.name ?? "To be decided"}</span>
              {match.status === "upcoming" ? null : <span className={cn("grid h-7 min-w-7 place-items-center rounded-md font-display text-xl font-bold leading-none", row.won && "bg-brand-300 text-ink")}>{row.score}</span>}
            </div>
          ))}
        </div>
        {match.status === "upcoming" && whenText ? <p className="mt-2 text-sm text-white/70">{whenText}</p> : null}
      </Link>
    );
  }
  return (
    <Link href={`/matches/${match.id}`} className={cn("grid items-center gap-4 rounded-2xl bg-arena-panel px-4 py-3 transition-colors hover:bg-arena-lift md:grid-cols-[minmax(0,1.1fr)_minmax(0,2fr)_auto]", className)}>
      <div className="flex min-w-0 items-center gap-3">
        <GameThumb game={game} size="md" />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white/85">{match.tournament?.name ?? game ?? "Match"}</p>
          <p className="mt-0.5 truncate text-xs text-white/65">{match.roundLabel ?? `Match #${match.id}`}{whenText ? `, ${whenText}` : ""}</p>
        </div>
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <span className={cn("flex min-w-0 items-center justify-end gap-2 text-sm font-semibold", homeWon ? "text-brand-200" : "text-white/85")}><span className="truncate">{match.homeTeam?.name ?? "TBD"}</span><ClanTagBadge clan={match.homeTeam?.clan} link={false} /></span>
        <span className="font-display text-2xl font-bold leading-none text-white">{match.homeTeam && match.awayTeam ? `${match.homeScore} : ${match.awayScore}` : "vs"}</span>
        <span className={cn("flex min-w-0 items-center gap-2 text-sm font-semibold", awayWon ? "text-brand-200" : "text-white/85")}><ClanTagBadge clan={match.awayTeam?.clan} link={false} /><span className="truncate">{match.awayTeam?.name ?? "TBD"}</span></span>
      </div>
      <div className="flex items-center justify-end gap-3">
        <StatusPill status={match.status} />
        {match.streamUrl && match.status === "live" && <span className="inline-flex items-center gap-1 text-xs text-brand-300"><Play className="h-3 w-3" fill="currentColor" /> Watch</span>}
      </div>
    </Link>
  );
}
