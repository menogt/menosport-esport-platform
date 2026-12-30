import { useEffect, useRef, type CSSProperties } from "react";
import { Link } from "wouter";
import { FORMAT_LABELS, type TournamentFormat } from "@shared/arena";
import { Score } from "@/components/arena/Score";
import { useIntroDone } from "@/fx/intro";
import { FX_COLORS } from "@/fx/motion";
import { fx } from "@/fx/particles";
import { useRealtimeTables } from "@/hooks/useRealtimeTables";
import { finalTree, shortTeamName, wonMatch, type TreeMatch, type TreeTeam } from "@/lib/bracketTree";
import { trpc } from "@/lib/trpc";

const isElimination = (format: TournamentFormat) => format === "single_elimination" || format === "double_elimination";

/** The bracket on the homepage: the live one, otherwise the most recent finished one. */
function useHeroBracket() {
  const utils = trpc.useUtils();
  const featured = trpc.tournaments.featured.useQuery();
  const live = featured.data?.find(row => row.status === "live" && isElimination(row.format));
  const finished = trpc.tournaments.list.useQuery({ status: "completed", limit: 12 }, { enabled: featured.isFetched && !live });
  const lastFinished = finished.data?.filter(row => isElimination(row.format)).sort((a, b) => +new Date(b.startsAt) - +new Date(a.startsAt))[0];
  const tournament = live ?? lastFinished ?? null;
  const matches = trpc.matches.byTournament.useQuery({ tournamentId: tournament?.id ?? 0 }, { enabled: Boolean(tournament) });

  useRealtimeTables(
    tournament ? [{ table: "matches", filter: `tournament_id=eq.${tournament.id}` }] : [],
    () => void utils.matches.byTournament.invalidate({ tournamentId: tournament?.id }),
    Boolean(live),
  );

  const settled = featured.isFetched && (Boolean(live) || finished.isFetched) && (!tournament || matches.isFetched);
  return { tournament, tree: finalTree(matches.data ?? []), settled };
}

export function HeroBracket() {
  const { tournament, tree, settled } = useHeroBracket();
  const game = tournament?.game;
  const final = tree?.final;
  const live = final?.status === "live";
  const played = Boolean(final && final.status !== "upcoming");
  const introDone = useIntroDone();
  const play = settled && introDone;
  const root = useRef<HTMLDivElement>(null);

  // Sparks where the two sides of the final meet, timed to the close-left/close-right keyframes.
  useEffect(() => {
    if (!play || !final) return;
    const timer = window.setTimeout(() => {
      const box = root.current?.querySelector(".hb-final__sides")?.getBoundingClientRect();
      if (box && box.top < window.innerHeight) fx.burst(box.left + box.width / 2, box.top + box.height / 2, { colors: [FX_COLORS.ice, FX_COLORS.coral, FX_COLORS.apricot], power: 0.8, branches: 8, shards: 22 });
    }, 1380);
    return () => window.clearTimeout(timer);
  }, [play, final?.id]);
  const name = (team: TreeTeam | undefined) => (team ? shortTeamName(team.name, game) : null);

  const sides = [
    { side: "home", team: final?.homeTeam, score: final?.homeScore ?? 0, feeder: tree?.home },
    { side: "away", team: final?.awayTeam, score: final?.awayScore ?? 0, feeder: tree?.away },
  ] as const;

  const plate = (
    <>
      <div className="hb-final__bar">
        <span>{tournament ? <><strong>{tournament.name}</strong>, {(final?.roundLabel ?? "Final").toLowerCase()}{final?.bestOf ? `, best of ${final.bestOf}` : ""}</> : settled ? "The next final" : "Loading the bracket"}</span>
        {live ? <span className="live-tag">Live</span> : final?.status === "completed" ? <span>Final score</span> : final?.scheduledAt ? <span>{new Date(final.scheduledAt).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span> : null}
      </div>
      <div className="hb-final__sides">
        {sides.map(({ side, team, score, feeder }) => (
          <div key={side} className={`hb-side hb-side--${side} ${team ? "" : "hb-side--pending"}`}>
            <span className="hb-side__name">{name(team) ?? (!settled ? "" : feeder ? `Winner of ${feeder.roundLabel?.replace(/s$/, "").toLowerCase() ?? "the last match"} ${feeder.position}` : "Open slot")}</span>
            {team && played && <Score value={score} />}
          </div>
        ))}
      </div>
    </>
  );

  return (
    <div>
      <div ref={root} className="hb" data-play={play} data-live={live}>
        <Feeder match={tree?.home} game={game} settled={settled} />
        <Wires match={tree?.home} />
        {final ? (
          <Link href={`/matches/${final.id}`} className="hb-final" aria-label={`Open the match: ${name(final.homeTeam) ?? "to be decided"} ${final.homeScore}, ${name(final.awayTeam) ?? "to be decided"} ${final.awayScore}`}>{plate}</Link>
        ) : (
          <div className="hb-final">{plate}</div>
        )}
        <Wires match={tree?.away} right />
        <Feeder match={tree?.away} game={game} settled={settled} right />
      </div>
      <div className="hb__foot">
        {tournament ? (
          <>
            <span>{FORMAT_LABELS[tournament.format]}, {tournament.registeredCount} teams. {tournament.status === "live" ? "Scores update here as captains confirm them." : "The most recent final on the platform."}</span>
            <Link href={`/brackets/${tournament.id}`} className="text-link">See the full bracket</Link>
          </>
        ) : settled ? (
          <>
            <span>No bracket has been played yet. The first one will show up here.</span>
            <Link href="/tournaments/new" className="text-link">Start a tournament</Link>
          </>
        ) : <span>&nbsp;</span>}
      </div>
    </div>
  );
}

type FeederMatch = TreeMatch | null | undefined;

function Feeder({ match, game, settled, right = false }: { match: FeederMatch; game?: string | null; settled: boolean; right?: boolean }) {
  const rows = [
    { team: match?.homeTeam, score: match?.homeScore },
    { team: match?.awayTeam, score: match?.awayScore },
  ];
  return (
    <div className={`hb-feeder ${right ? "hb-feeder--right" : ""}`}>
      {rows.map(({ team, score }, index) => (
        <div key={index} className="hb-slot" data-won={match ? wonMatch(match, team?.id) : false} data-open={settled && !team} style={{ "--i": index } as CSSProperties}>
          <span>{team ? shortTeamName(team.name, game) : settled ? "Open slot" : ""}</span>
          {team && match?.status !== "upcoming" && <b>{score}</b>}
        </div>
      ))}
    </div>
  );
}

/** Connects a semifinal to its side of the final. The winner's wire is lit and runs all the way through. */
function Wires({ match, right = false }: { match: FeederMatch; right?: boolean }) {
  const homeWon = Boolean(match && wonMatch(match, match.homeTeam?.id));
  const awayWon = Boolean(match && wonMatch(match, match.awayTeam?.id));
  const through = homeWon ? "M0 25H50V50H100" : awayWon ? "M0 75H50V50H100" : null;
  return (
    <>
      <svg className={`hb-wire hb-wire--side ${right ? "hb-wire--right" : ""}`} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {!homeWon && <path d="M0 25H50V50" />}
        {!awayWon && <path d="M0 75H50V50" />}
        {through ? <><path className="won" d={through} /><path className="pulse" d={through} /></> : <path d="M50 50H100" />}
      </svg>
      <svg className="hb-wire hb-wire--down" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path className={through ? "won" : undefined} d="M50 0V100" />
      </svg>
    </>
  );
}
