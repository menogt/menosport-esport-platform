import type { CSSProperties } from "react";
import { findGame, type GameDefinition } from "@shared/games";

type GameTheme = { field: string; line: string; accent: string };

/** Each game has one light. `field` is the unlit surface, `line` and `accent` are the light on it. */
const THEMES: Record<GameDefinition["accent"], GameTheme> = {
  lime: { field: "#04211a", line: "#1fe3a0", accent: "#1fe3a0" },
  blue: { field: "#28060a", line: "#ff3b47", accent: "#ff7680" },
  orange: { field: "#251403", line: "#ffa31a", accent: "#ffa31a" },
  violet: { field: "#04192a", line: "#28b4ff", accent: "#5ec8ff" },
};

/** Accents for things without a game of their own, such as clan emblems. */
export const ACCENTS = ["#ffa31a", "#28b4ff", "#1fe3a0", "#ff3b47"] as const;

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
