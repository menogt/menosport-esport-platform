import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link } from "wouter";
import { ChevronDown, Trophy } from "lucide-react";
import type { BracketKind, MatchStatus, TournamentFormat } from "@shared/arena";
import { ClanTagBadge } from "@/components/ClanTagBadge";
import { cn } from "@/lib/utils";

export type BracketTeamView = { id: number; name: string; tag: string; logoUrl?: string | null; clan?: { id?: number; name?: string; tag: string; verified?: boolean } | null } | null;

export type BracketMatchView = {
  id: number;
  bracket: BracketKind;
  round: number;
  position: number;
  homeTeam: BracketTeamView;
  awayTeam: BracketTeamView;
  homeScore: number;
  awayScore: number;
  status: MatchStatus;
  winnerTeamId: number | null;
  scheduledAt: Date | string | null;
  roundLabel?: string;
  bestOf?: number;
  nextMatchId?: number | null;
  nextMatchSlot?: string | null;
};

type Column = { key: string; label: string; matches: BracketMatchView[] };
type Section = { title: string; columns: Column[] };
type Trace = { teamId: number | null; onTrace: (teamId: number | null) => void };

function groupRounds(matches: BracketMatchView[], bracket: BracketKind, fallbackLabel: (round: number, total: number) => string): Column[] {
  const subset = matches.filter(match => match.bracket === bracket);
  const rounds = Array.from(new Set(subset.map(match => match.round))).sort((a, b) => a - b);
  return rounds.map(round => {
    const inRound = subset.filter(match => match.round === round).sort((a, b) => a.position - b.position);
    return { key: `${bracket}-${round}`, label: inRound[0]?.roundLabel ?? fallbackLabel(round, rounds.length), matches: inRound };
  });
}

const eliminationLabel = (round: number, total: number) => {
  const remaining = total - round;
  if (remaining === 0) return "Final";
  if (remaining === 1) return "Semifinals";
  if (remaining === 2) return "Quarterfinals";
  return `Round ${round}`;
};

/**
 * Multi-format bracket renderer.
 * - elimination formats: one column per round, wired together. The winner's wire
 *   is gold, and pointing at a team lights its whole run.
 * - round_robin / swiss: rounds rendered as lists (standings live in StandingsTable).
 * Mobile: rounds collapse into an accordion so nothing needs horizontal scrolling.
 */
export default function BracketView({ matches, format, highlightTeamId, linkMatches = true }: { matches: BracketMatchView[]; format: TournamentFormat; highlightTeamId?: number | null; linkMatches?: boolean }) {
  const [tracedTeam, setTracedTeam] = useState<number | null>(null);
  const trace: Trace = { teamId: tracedTeam, onTrace: setTracedTeam };

  const sections = useMemo<Section[]>(() => {
    if (!matches.length) return [];
    if (format === "double_elimination") {
      return [
        { title: "Upper bracket", columns: groupRounds(matches, "winners", eliminationLabel) },
        { title: "Lower bracket", columns: groupRounds(matches, "losers", round => `Lower round ${round}`) },
        { title: "Grand final", columns: groupRounds(matches, "grand_final", round => (round > 1 ? "Reset" : "Grand final")) },
      ].filter(section => section.columns.length);
    }
    if (format === "round_robin") return [{ title: "Round robin", columns: groupRounds(matches, "round_robin", round => `Round ${round}`) }];
    if (format === "swiss") return [{ title: "Swiss rounds", columns: groupRounds(matches, "swiss", round => `Swiss round ${round}`) }];
    return [{ title: "Bracket", columns: groupRounds(matches, "winners", eliminationLabel) }];
  }, [matches, format]);

  if (!matches.length) {
    return (
      <div className="grid min-h-[320px] place-items-center rounded-2xl border border-dashed border-white/25 p-8 text-center">
        <div>
          <Trophy className="mx-auto h-8 w-8 text-white/70" />
          <p className="mt-4 text-base font-semibold text-white">The draw has not been published yet</p>
          <p className="mt-2 max-w-sm text-sm leading-6 text-white/70">Once the organizer publishes it, every round appears here and updates as results are confirmed.</p>
        </div>
      </div>
    );
  }

  const listMode = format === "round_robin" || format === "swiss";

  return (
    <div className="space-y-12">
      {sections.map(section => (
        <div key={section.title}>
          {sections.length > 1 && <h3 className="mb-5 text-2xl font-bold text-white">{section.title}</h3>}
          <div className="hidden md:block">
            {listMode ? (
              <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                {section.columns.map(column => (
                  <div key={column.key}>
                    <p className="mb-3 text-sm font-medium text-white/70">{column.label}</p>
                    <div className="space-y-3">{column.matches.map(match => <MatchCardCompact key={match.id} match={match} highlightTeamId={highlightTeamId} link={linkMatches} trace={trace} />)}</div>
                  </div>
                ))}
              </div>
            ) : (
              <WiredRounds section={section} highlightTeamId={highlightTeamId} link={linkMatches} trace={trace} />
            )}
          </div>
          <div className="space-y-2 md:hidden">
            {section.columns.map((column, index) => <MobileRound key={column.key} column={column} defaultOpen={index === section.columns.length - 1 || column.matches.some(match => match.status === "live")} highlightTeamId={highlightTeamId} link={linkMatches} />)}
          </div>
        </div>
      ))}
    </div>
  );
}

type Wire = { key: string; d: string; round: number; winnerId: number | null };

/** Rounds laid out in columns, with a wire from every match to the slot its winner takes. */
function WiredRounds({ section, highlightTeamId, link, trace }: { section: Section; highlightTeamId?: number | null; link: boolean; trace: Trace }) {
  const ref = useRef<HTMLDivElement>(null);
  const [wires, setWires] = useState<Wire[]>([]);

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const measure = () => {
      const origin = root.getBoundingClientRect();
      const next: Wire[] = [];
      section.columns.forEach((column, columnIndex) => {
        for (const match of column.matches) {
          if (!match.nextMatchId) continue;
          const from = root.querySelector(`[data-match="${match.id}"]`)?.getBoundingClientRect();
          const to = root.querySelector(`[data-match="${match.nextMatchId}"] [data-slot-side="${match.nextMatchSlot === "away" ? "away" : "home"}"]`)?.getBoundingClientRect();
          if (!from || !to) continue;
          const x1 = from.right - origin.left;
          const y1 = from.top + from.height / 2 - origin.top;
          const x2 = to.left - origin.left - 8;
          const y2 = to.top + to.height / 2 - origin.top;
          const mid = Math.round((x1 + x2) / 2);
          next.push({ key: `${match.id}-${match.nextMatchId}`, d: `M${x1} ${y1}H${mid}V${y2}H${x2}`, round: columnIndex, winnerId: match.status === "completed" ? match.winnerTeamId : null });
        }
      });
      setWires(next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    return () => observer.disconnect();
  }, [section]);

  return (
    <div className="overflow-x-auto pb-3">
      <div ref={ref} className="relative flex w-max min-w-full items-stretch gap-16">
        <svg className="bracket-wires" data-tracing={trace.teamId != null} aria-hidden="true">
          {[...wires].sort((a, b) => Number(a.winnerId != null) - Number(b.winnerId != null)).map(wire => (
            <path key={wire.key} d={wire.d} data-won={wire.winnerId != null} data-traced={trace.teamId != null && wire.winnerId === trace.teamId} style={{ "--round": wire.round } as CSSProperties} />
          ))}
        </svg>
        {section.columns.map(column => (
          <div key={column.key} className="flex min-w-[272px] max-w-[560px] flex-1 flex-col">
            <p className="mb-3 text-sm font-medium text-white/70">{column.label}</p>
            <div className="flex flex-1 flex-col justify-around gap-5">
              {column.matches.map(match => <MatchCardCompact key={match.id} match={match} highlightTeamId={highlightTeamId} link={link} trace={trace} />)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function MobileRound({ column, defaultOpen, highlightTeamId, link }: { column: Column; defaultOpen: boolean; highlightTeamId?: number | null; link: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-2xl bg-arena-bg">
      <button type="button" aria-expanded={open} onClick={() => setOpen(value => !value)} className="flex min-h-12 w-full items-center justify-between px-4 text-left">
        <span className="text-base font-semibold text-white">{column.label}</span>
        <span className="flex items-center gap-2 text-sm text-white/70">{column.matches.length} {column.matches.length === 1 ? "match" : "matches"} <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} /></span>
      </button>
      {open && <div className="space-y-3 px-3 pb-3">{column.matches.map(match => <MatchCardCompact key={match.id} match={match} highlightTeamId={highlightTeamId} link={link} />)}</div>}
    </div>
  );
}

function statusMeta(match: BracketMatchView) {
  switch (match.status) {
    case "live": return { label: "Live", tone: "live-tag" };
    case "completed": return { label: "Final score", tone: "text-white/70" };
    case "waiting": return { label: "Waiting for result", tone: "text-orange-300" };
    case "disputed": return { label: "Disputed", tone: "text-red-300" };
    default: return { label: match.scheduledAt ? new Date(match.scheduledAt).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "Not scheduled", tone: "text-white/70" };
  }
}

export function MatchCardCompact({ match, highlightTeamId, link = true, trace }: { match: BracketMatchView; highlightTeamId?: number | null; link?: boolean; trace?: Trace }) {
  const meta = statusMeta(match);
  const played = match.status !== "upcoming";
  const row = (side: "home" | "away") => {
    const team = side === "home" ? match.homeTeam : match.awayTeam;
    return (
      <TeamRow
        side={side}
        team={team}
        score={played ? (side === "home" ? match.homeScore : match.awayScore) : null}
        winner={match.status === "completed" && match.winnerTeamId !== null && match.winnerTeamId === team?.id}
        lost={match.status === "completed" && match.winnerTeamId !== null && match.winnerTeamId !== team?.id}
        highlighted={highlightTeamId != null && highlightTeamId === team?.id}
        trace={trace}
      />
    );
  };
  const body = (
    <div data-match={match.id} className={cn("relative rounded-2xl bg-arena-lift p-2 transition-colors", link && "hover:brightness-110", match.status === "live" && "outline-2 outline-live", match.status === "disputed" && "outline-2 outline-red-300")}>
      <div className="flex items-center justify-between px-2 pb-1.5 pt-0.5 text-xs">
        <span className={cn("font-medium", meta.tone, "text-xs")}>{meta.label}</span>
        <span className="text-white/70">{match.bestOf && match.bestOf > 1 ? `Best of ${match.bestOf}` : `Match ${match.id}`}</span>
      </div>
      {row("home")}
      {row("away")}
    </div>
  );
  return link ? <Link href={`/matches/${match.id}`} className="block rounded-2xl">{body}</Link> : body;
}

function TeamRow({ side, team, score, winner, lost, highlighted, trace }: { side: "home" | "away"; team: BracketTeamView; score: number | null; winner: boolean; lost: boolean; highlighted: boolean; trace?: Trace }) {
  const traced = trace?.teamId != null && trace.teamId === team?.id;
  return (
    <div
      data-slot-side={side}
      onPointerEnter={() => trace?.onTrace(team?.id ?? null)}
      onPointerLeave={() => trace?.onTrace(null)}
      className={cn("flex min-h-10 items-center gap-2 rounded-md px-2 transition-colors", highlighted && "outline-1 -outline-offset-1 outline-brand-300", traced && "bg-arena-bg")}
    >
      {team?.logoUrl && <img src={team.logoUrl} alt="" className="h-6 w-6 shrink-0 rounded object-cover" />}
      <span className={cn("flex min-w-0 flex-1 items-center gap-1.5 text-sm", team ? (lost ? "text-white/70" : "font-semibold text-white") : "text-white/70")}>
        <span className="truncate">{team?.name ?? "To be decided"}</span>
        {team?.clan && <ClanTagBadge clan={team.clan} link={false} />}
      </span>
      {team && score != null && <span className={cn("grid h-7 min-w-7 place-items-center rounded font-display text-xl font-bold leading-none", winner ? "bg-brand-300 text-ink" : "text-white/80")}>{score}</span>}
    </div>
  );
}

export function BracketLegend() {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-white/70">
      <span className="flex items-center gap-2"><i className="h-1 w-6 bg-brand-300" /> Winner's path</span>
      <span className="live-tag">Live</span>
      <span className="hidden md:inline">Point at a team to follow its run</span>
    </div>
  );
}
