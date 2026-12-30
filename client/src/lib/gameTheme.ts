import type { CSSProperties } from "react";
import { findGame, type GameDefinition } from "@shared/games";

type GameTheme = { field: string; line: string; accent: string };

/** Each game takes one palette accent as a flat field, with its diagram drawn in a deeper shade of the same hue. */
const THEMES: Record<GameDefinition["accent"], GameTheme> = {
  lime: { field: "#92e2b7", line: "#1f6b50", accent: "#92e2b7" },
  blue: { field: "#fc7e76", line: "#7f1f22", accent: "#fc9a93" },
  orange: { field: "#fdb85b", line: "#7d4408", accent: "#fdb85b" },
  violet: { field: "#8adcf1", line: "#135a70", accent: "#8adcf1" },
};

/** Accents for things without a game of their own, such as clan emblems. */
export const ACCENTS = ["#fdb85b", "#8adcf1", "#92e2b7", "#fc7e76"] as const;

export function gameTheme(game: string | null | undefined): GameTheme {
  return THEMES[findGame(game)?.accent ?? "blue"];
}

export function gameAccent(game: string | null | undefined): string {
  return gameTheme(game).accent;
}

export function gameStyle(game: string | null | undefined): CSSProperties {
  const theme = gameTheme(game);
  return { "--game-field": theme.field, "--game-line": theme.line, "--game-accent": theme.accent } as CSSProperties;
}
