import type { BracketKind, MatchStatus } from "@shared/arena";
import { findGame } from "@shared/games";

export type TreeTeam = { id: number; name: string; tag: string } | null;

export type TreeMatch = {
  id: number;
  bracket: BracketKind;
  round: number;
  position: number;
  homeTeam: TreeTeam;
  awayTeam: TreeTeam;
  homeScore: number;
  awayScore: number;
  status: MatchStatus;
  winnerTeamId: number | null;
  nextMatchId?: number | null;
  nextMatchSlot?: string | null;
  roundLabel?: string;
  bestOf?: number;
};

export type FinalTree<M extends TreeMatch> = { final: M; home: M | null; away: M | null };

/**
 * Finds the deciding match of an elimination bracket and the match that feeds
 * each of its two sides. Returns null for formats without a final (round robin,
 * swiss) or before the draw is published.
 */
export function finalTree<M extends TreeMatch>(matches: readonly M[]): FinalTree<M> | null {
  const grandFinals = matches.filter(match => match.bracket === "grand_final").sort((a, b) => a.round - b.round);
  const winners = matches.filter(match => match.bracket === "winners");
  const lastRound = Math.max(0, ...winners.map(match => match.round));
  const final = grandFinals[0] ?? winners.filter(match => match.round === lastRound).sort((a, b) => a.position - b.position)[0];
  if (!final) return null;

  const feeder = (slot: "home" | "away") => {
    const linked = matches.find(match => match.nextMatchId === final.id && match.nextMatchSlot === slot);
    if (linked) return linked;
    if (final.bracket !== "winners") return null;
    const position = final.position * 2 - (slot === "home" ? 1 : 0);
    return winners.find(match => match.round === final.round - 1 && match.position === position) ?? null;
  };
  return { final, home: feeder("home"), away: feeder("away") };
}

/** "Astra Forge Valorant" reads as "Astra Forge" when the game is already on screen. */
export function shortTeamName(name: string, game?: string | null): string {
  const definition = findGame(game);
  for (const suffix of [definition?.name, definition?.shortName, game]) {
    if (!suffix) continue;
    const trimmed = name.toLowerCase().endsWith(` ${suffix.toLowerCase()}`) ? name.slice(0, -suffix.length - 1).trim() : "";
    if (trimmed) return trimmed;
  }
  return name;
}

/** True when `teamId` won `match`, i.e. its wire to the next round is lit. */
export const wonMatch = (match: TreeMatch, teamId: number | null | undefined) => match.status === "completed" && teamId != null && match.winnerTeamId === teamId;

export type ClickModifiers = {
  button: number;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
};

/**
 * True only for an unmodified primary click. Modified or non-primary clicks
 * (Ctrl/Cmd/Shift/Alt/middle-click) should let the browser follow the `<Link>`
 * directly instead of opening the in-page match pop-up.
 */
export const isPlainLeftClick = (event: ClickModifiers) =>
  event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
