import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { ChevronDown, RotateCcw, Trophy } from "lucide-react";
import type { BracketKind, MatchStatus, TournamentFormat } from "@shared/arena";
import { ClanTagBadge } from "@/components/ClanTagBadge";
import { MatchClash } from "@/components/arena/MatchClash";
import { LogoMark } from "@/components/Logo";
import { scrollToMiddle } from "@/components/SmoothScrollProvider";
import { playBracket } from "@/fx/bracketPlay";
import { dealFromCore, useDeal } from "@/fx/deal";
import { FX_COLORS, reducedMotion, whenSeen } from "@/fx/motion";
import { fx } from "@/fx/particles";
import { isPlainLeftClick } from "@/lib/bracketTree";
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
type OpenMatch = (match: BracketMatchView) => void;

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
 * - elimination formats: the final sits in the middle with a half of the draw on
 *   each side (one column per round where the draw does not split evenly). It
 *   opens from the final outwards. The winner's wire is gold, and pointing at a
 *   team lights its whole run.
 * - round_robin / swiss: rounds rendered as lists (standings live in StandingsTable).
 * A match opens as a pop-up; ctrl or middle click still opens its room directly.
 * Mobile: rounds collapse into an accordion so nothing needs horizontal scrolling.
 */
export default function BracketView({ matches, format, highlightTeamId, linkMatches = true }: { matches: BracketMatchView[]; format: TournamentFormat; highlightTeamId?: number | null; linkMatches?: boolean }) {
  const [tracedTeam, setTracedTeam] = useState<number | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);
  const trace: Trace = { teamId: tracedTeam, onTrace: setTracedTeam };
  const onOpen: OpenMatch | undefined = linkMatches ? match => setOpenId(match.id) : undefined;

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
              <DealtGrid className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                {section.columns.map(column => (
                  <div key={column.key}>
                    <p className="mb-3 text-sm font-medium text-white/70">{column.label}</p>
                    <div className="space-y-3">{column.matches.map(match => <MatchCardCompact key={match.id} match={match} highlightTeamId={highlightTeamId} link={linkMatches} trace={trace} onOpen={onOpen} />)}</div>
                  </div>
                ))}
              </DealtGrid>
            ) : (
              <WiredRounds section={section} highlightTeamId={highlightTeamId} link={linkMatches} trace={trace} onOpen={onOpen} />
            )}
          </div>
          <DealtGrid className="space-y-2 md:hidden">
            {section.columns.map((column, index) => <MobileRound key={column.key} column={column} defaultOpen={index === section.columns.length - 1 || column.matches.some(match => match.status === "live")} highlightTeamId={highlightTeamId} link={linkMatches} onOpen={onOpen} />)}
          </DealtGrid>
        </div>
      ))}
      <MatchClash match={matches.find(match => match.id === openId) ?? null} onClose={() => setOpenId(null)} />
    </div>
  );
}

function DealtGrid({ className, children }: { className: string; children: React.ReactNode }) {
  const ref = useDeal<HTMLDivElement>([]);
  return <div ref={ref} className={className}>{children}</div>;
}

type Side = "left" | "core" | "right";
/** `depth` counts rounds away from the final, which is the order the bracket opens in. */
type Round = Column & { side: Side; depth: number };

/** Puts the final in the middle and each half of the draw on its own side. Keeps one direction when the draw does not split. */
export function arrangeRounds(columns: Column[]): Round[] {
  const deepest = columns.length - 1;
  const oneWay = columns.map((column, index): Round => ({ ...column, side: index === deepest ? "core" : "left", depth: deepest - index }));
  const last = columns[deepest];
  if (!last || deepest < 1 || last.matches.length !== 1) return oneWay;

  const byId = new Map(columns.flatMap(column => column.matches).map(match => [match.id, match]));
  const finalId = last.matches[0]!.id;
  const sideOf = (match: BracketMatchView): Side | null => {
    let current: BracketMatchView | undefined = match;
    for (let hops = 0; current && hops <= deepest; hops++) {
      if (current.nextMatchId === finalId) return current.nextMatchSlot === "away" ? "right" : "left";
      current = current.nextMatchId ? byId.get(current.nextMatchId) : undefined;
    }
    return null;
  };
  const half = (side: Side) => oneWay.slice(0, deepest).map(round => ({ ...round, key: `${round.key}-${side}`, side, matches: round.matches.filter(match => sideOf(match) === side) }));
  const left = half("left");
  const right = half("right");
  const placed = [...left, ...right].reduce((sum, round) => sum + round.matches.length, 0);
  const total = byId.size - 1;
  if (placed !== total || [...left, ...right].some(round => !round.matches.length)) return oneWay;
  return [...left, oneWay[deepest]!, ...right.reverse()];
}

type Wire = { key: string; d: string; depth: number; winnerId: number | null; live: boolean };

/** Position inside `root` from layout, not from the screen, so a card that is mid-turn still measures at its final place. */
function placeIn(root: HTMLElement, element: HTMLElement) {
  let x = 0;
  let y = 0;
  for (let node: HTMLElement | null = element; node && node !== root; node = node.offsetParent as HTMLElement | null) { x += node.offsetLeft; y += node.offsetTop; }
  return { left: x, right: x + element.offsetWidth, middle: y + element.offsetHeight / 2 };
}

const CORE_CARD = '[data-side="core"] [data-match]';

/** Rounds laid out around the final, with a wire from every match to the slot its winner takes. */
function WiredRounds({ section, highlightTeamId, link, trace, onOpen }: { section: Section; highlightTeamId?: number | null; link: boolean; trace: Trace; onOpen?: OpenMatch }) {
  const scroller = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const replaying = useRef(false);
  const [wires, setWires] = useState<Wire[]>([]);
  const [state, setState] = useState<"waiting" | "playing" | "done">(() => (reducedMotion() ? "done" : "waiting"));
  const rounds = useMemo(() => arrangeRounds(section.columns), [section]);
  const ready = wires.length > 0 || rounds.length < 2;
  const last = section.columns[section.columns.length - 1]?.matches;
  const final = last?.length === 1 ? last[0] : undefined;
  const champion = final?.status === "completed" && !final.nextMatchId ? (final.winnerTeamId === final.homeTeam?.id ? final.homeTeam : final.awayTeam) : null;

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const measure = () => {
      // A bracket wider than the screen starts at its core, until someone scrolls it.
      const box = scroller.current;
      const core = root.querySelector<HTMLElement>('[data-side="core"]');
      if (box && core && !moved.current) box.scrollLeft = core.offsetLeft + core.offsetWidth / 2 - box.clientWidth / 2;
      const next: Wire[] = [];
      for (const round of rounds) {
        for (const match of round.matches) {
          if (!match.nextMatchId) continue;
          const from = root.querySelector<HTMLElement>(`[data-match="${match.id}"]`);
          const to = root.querySelector<HTMLElement>(`[data-match="${match.nextMatchId}"] [data-slot-side="${match.nextMatchSlot === "away" ? "away" : "home"}"]`);
          if (!from || !to || !from.offsetParent) continue;
          const a = placeIn(root, from);
          const b = placeIn(root, to);
          const [x1, x2] = round.side === "right" ? [a.left, b.right + 8] : [a.right, b.left - 8];
          const mid = Math.round((x1 + x2) / 2);
          next.push({ key: `${match.id}-${match.nextMatchId}`, d: `M${x1} ${a.middle}H${mid}V${b.middle}H${x2}`, depth: round.depth, winnerId: match.status === "completed" ? match.winnerTeamId : null, live: match.status === "live" });
        }
      }
      setWires(next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    return () => observer.disconnect();
  }, [rounds]);

  useEffect(() => {
    if (state !== "waiting" || !ready || !ref.current) return;
    const start = () => setState("playing");
    // The show starts at the final, so wait for that, unless it is so far down that the panel would look empty.
    const core = ref.current.querySelector<HTMLElement>(CORE_CARD);
    if (core && (replaying.current || placeIn(ref.current, core).middle < window.innerHeight * 0.6)) return whenSeen(core, start, "-10% 0px -10% 0px");
    return whenSeen(ref.current, start, "0px 0px -30% 0px");
  }, [state, ready]);

  useLayoutEffect(() => {
    if (state === "playing" && ref.current) return playBracket(ref.current, () => setState("done"));
  }, [state]);

  const replay = useCallback(() => {
    const core = ref.current?.querySelector<HTMLElement>(CORE_CARD);
    if (core) {
      const box = core.getBoundingClientRect();
      if (box.top < 80 || box.bottom > window.innerHeight) scrollToMiddle(core);
      const side = scroller.current;
      if (side && ref.current) { const at = placeIn(ref.current, core); side.scrollLeft = (at.left + at.right - side.clientWidth) / 2; }
    }
    replaying.current = true;
    setState("waiting");
  }, []);

  return (
    <div className="relative">
      <div ref={scroller} className="bk-scroll" onWheel={() => { moved.current = true; }} onPointerDown={() => { moved.current = true; }}>
        <div ref={ref} className="bk" data-state={state} data-rounds={rounds.length} data-split={rounds.some(round => round.side === "right")} onClick={state === "playing" ? () => setState("done") : undefined}>
          <svg className="bracket-wires" data-tracing={trace.teamId != null} aria-hidden="true">
            {wires.map(wire => (
              <g key={wire.key} data-depth={wire.depth}>
                <path className="bk-wire" d={wire.d} pathLength={1} data-live={wire.live || undefined} />
                <path className="bk-comet" d={wire.d} pathLength={1} />
              </g>
            ))}
            {wires.filter(wire => wire.winnerId != null).map(wire => (
              <g key={wire.key} data-depth={wire.depth}><path className="bk-won" d={wire.d} pathLength={1} data-traced={trace.teamId != null && wire.winnerId === trace.teamId} /></g>
            ))}
          </svg>
          {rounds.map(round => (
            <div key={round.key} className="bk-round" data-side={round.side} data-depth={round.depth}>
              <p className="bk-label">{round.label}</p>
              <div className="bk-round__matches">
                {round.matches.map(match => <MatchCardCompact key={match.id} match={match} highlightTeamId={highlightTeamId} link={link} trace={trace} onOpen={onOpen} />)}
                {round.side === "core" && champion && <p className="bk-champion"><Trophy size={18} aria-hidden="true" /> {champion.name}</p>}
                {round.side === "core" && <span className="bk-core" aria-hidden="true"><LogoMark /></span>}
              </div>
            </div>
          ))}
        </div>
      </div>
      {!reducedMotion() && <button type="button" className="bk-replay" onClick={replay} disabled={state !== "done"}><RotateCcw size={15} aria-hidden="true" /> Play it again</button>}
    </div>
  );
}

function MobileRound({ column, defaultOpen, highlightTeamId, link, onOpen }: { column: Column; defaultOpen: boolean; highlightTeamId?: number | null; link: boolean; onOpen?: OpenMatch }) {
  const [open, setOpen] = useState(defaultOpen);
  const list = useRef<HTMLDivElement>(null);
  const opened = useRef(false);
  useLayoutEffect(() => {
    if (open && opened.current && list.current) dealFromCore(list.current, Array.from(list.current.children) as HTMLElement[]);
    opened.current = true;
  }, [open]);
  return (
    <div className="rounded-2xl bg-arena-bg">
      <button type="button" aria-expanded={open} onClick={() => setOpen(value => !value)} className="flex min-h-12 w-full items-center justify-between px-4 text-left">
        <span className="text-base font-semibold text-white">{column.label}</span>
        <span className="flex items-center gap-2 text-sm text-white/70">{column.matches.length} {column.matches.length === 1 ? "match" : "matches"} <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} /></span>
      </button>
      {open && <div ref={list} className="space-y-3 px-3 pb-3">{column.matches.map(match => <MatchCardCompact key={match.id} match={match} highlightTeamId={highlightTeamId} link={link} onOpen={onOpen} />)}</div>}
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

export function MatchCardCompact({ match, highlightTeamId, link = true, trace, onOpen }: { match: BracketMatchView; highlightTeamId?: number | null; link?: boolean; trace?: Trace; onOpen?: OpenMatch }) {
  const card = useRef<HTMLDivElement>(null);
  const lastStatus = useRef(match.status);
  // A result confirmed while someone is watching goes off on the card itself.
  useEffect(() => {
    if (lastStatus.current !== match.status && match.status === "completed") fx.from(card.current, { colors: [FX_COLORS.amber, FX_COLORS.text] });
    lastStatus.current = match.status;
  }, [match.status]);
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
    <div ref={card} data-match={match.id} className={cn("relative rounded-2xl bg-arena-lift p-2 transition-colors", link && "hover:brightness-110", match.status === "live" && "outline-2 outline-live", match.status === "disputed" && "outline-2 outline-red-300")}>
      <div className="flex items-center justify-between px-2 pb-1.5 pt-0.5 text-xs">
        <span className={cn("font-medium", meta.tone, "text-xs")}>{meta.label}</span>
        <span className="text-white/70">{match.bestOf && match.bestOf > 1 ? `Best of ${match.bestOf}` : `Match ${match.id}`}</span>
      </div>
      {row("home")}
      {row("away")}
    </div>
  );
  return link ? (
    <Link
      href={`/matches/${match.id}`}
      onClick={onOpen && (event => {
        if (!isPlainLeftClick(event)) return;
        event.preventDefault();
        onOpen(match);
      })}
      className="block rounded-2xl"
    >
      {body}
    </Link>
  ) : body;
}

function TeamRow({ side, team, score, winner, lost, highlighted, trace }: { side: "home" | "away"; team: BracketTeamView; score: number | null; winner: boolean; lost: boolean; highlighted: boolean; trace?: Trace }) {
  const traced = trace?.teamId != null && trace.teamId === team?.id;
  const firstTeam = useRef(team?.id);
  const firstScore = useRef(score);
  return (
    <div
      data-slot-side={side}
      onPointerEnter={() => trace?.onTrace(team?.id ?? null)}
      onPointerLeave={() => trace?.onTrace(null)}
      className={cn("flex min-h-10 items-center gap-2 rounded-md px-2 transition-colors", highlighted && "outline-1 -outline-offset-1 outline-brand-300", traced && "bg-arena-bg")}
    >
      {team?.logoUrl && <img src={team.logoUrl} alt="" className="h-6 w-6 shrink-0 rounded object-cover" />}
      <span key={`team-${team?.id ?? "open"}`} data-arrived={(team && team.id !== firstTeam.current) || undefined} className={cn("bk-name flex min-w-0 flex-1 items-center gap-1.5 text-sm", team ? (lost ? "text-white/70" : "font-semibold text-white") : "text-white/70")}>
        <span className="truncate">{team?.name ?? "To be decided"}</span>
        {team?.clan && <ClanTagBadge clan={team.clan} link={false} />}
      </span>
      {team && score != null && <span key={`score-${score}`} data-winner-score={winner || undefined} data-changed={score !== firstScore.current || undefined} className={cn("bk-score grid h-7 min-w-7 place-items-center rounded font-display text-xl font-bold leading-none", winner ? "bg-brand-300 text-ink" : "text-white/80")}>{score}</span>}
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
