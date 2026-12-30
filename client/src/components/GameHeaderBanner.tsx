import type { ReactNode } from "react";
import { findGame } from "@shared/games";
import { GameArt } from "@/components/arena/GameArt";
import { gameStyle } from "@/lib/gameTheme";
import { cn } from "@/lib/utils";

type GameHeaderBannerProps = {
  /** Game name, alias, or slug. Unknown games get the generic bracket diagram. */
  game: string | null | undefined;
  /** Uploaded artwork (a tournament or clan banner). Wins over the game's own image and clip. */
  imageUrl?: string | null;
  /** "hero" = page banner. "card" = 16:9 card top. */
  variant?: "hero" | "card";
  className?: string;
  children?: ReactNode;
};

/**
 * Banner for a game, tournament or clan: uploaded artwork when there is any, otherwise
 * play from the game itself. On a card it plays on hover.
 */
export default function GameHeaderBanner({ game, imageUrl, variant = "hero", className, children }: GameHeaderBannerProps) {
  const src = imageUrl ?? findGame(game)?.headerImage ?? null;
  const art = src ? <img src={src} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" /> : <GameArt game={game} play={variant === "card" ? "hover" : "visible"} small={variant === "card" || window.innerWidth < 700} />;
  const field = { ...gameStyle(game), background: "var(--game-field)" };

  if (variant === "card") {
    return (
      <div className={cn("relative isolate aspect-video w-full overflow-hidden", className)} style={field}>
        {art}
        {children && <div className="absolute inset-0">{children}</div>}
      </div>
    );
  }
  return (
    <div className={cn("page-shell grid gap-8 pt-6 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] md:items-end md:pt-10", className)}>
      <div className="order-2 md:order-1">{children}</div>
      <div className="field-host relative order-1 h-44 overflow-hidden rounded-3xl md:order-2 md:h-[300px]" style={field}>{art}</div>
    </div>
  );
}
