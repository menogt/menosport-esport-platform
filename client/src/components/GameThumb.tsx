import { findGame } from "@shared/games";
import { gameTheme } from "@/lib/gameTheme";
import { cn } from "@/lib/utils";

/** Small game badge for tournament cards, match rows, and clan rosters. */
export function GameThumb({ game, size = "sm", className }: { game: string | null | undefined; size?: "sm" | "md"; className?: string }) {
  const definition = findGame(game);
  return (
    <span
      className={cn("inline-grid shrink-0 place-items-center overflow-hidden rounded-md font-display font-bold leading-none", size === "sm" ? "h-6 min-w-11 px-1.5 text-sm" : "h-10 min-w-14 px-2 text-lg", className)}
      style={{ background: gameTheme(game).field, color: gameTheme(game).accent }}
      title={definition?.name ?? game ?? undefined}
    >
      {definition?.shortName ?? (game ?? "??").slice(0, 2).toUpperCase()}
    </span>
  );
}
