import type { ReactNode } from "react";
import { findGame } from "@shared/games";
import { Clip } from "@/components/arena/Clip";
import { GameField } from "@/components/arena/GameField";
import { clipForGame } from "@/lib/clips";
import { gameStyle } from "@/lib/gameTheme";
import { cn } from "@/lib/utils";

type GameHeaderBannerProps = {
  /** Game name, alias, or slug. Unknown games get the generic bracket diagram. */
  game: string | null | undefined;
  /** Uploaded artwork (a tournament or clan banner). Wins over the game's own image and diagram. */
  imageUrl?: string | null;
  /** "hero" = page banner. "card" = 16:9 card top. */
  variant?: "hero" | "card";
  className?: string;
  children?: ReactNode;
};

/**
 * Banner for a game, tournament or clan: uploaded artwork when there is any, otherwise the
 * game's diagram on its colour with a clip of play beside it. On a card the clip comes in on hover.
 */
export default function GameHeaderBanner({ game, imageUrl, variant = "hero", className, children }: GameHeaderBannerProps) {
  const src = imageUrl ?? findGame(game)?.headerImage ?? null;
  const art = src ? <img src={src} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" /> : <GameField game={game} className="absolute inset-0" />;
  const clip = src ? null : clipForGame(game);
  const field = { ...gameStyle(game), background: "var(--game-field)" };

  if (variant === "card") {
    return (
      <div className={cn("relative isolate aspect-video w-full overflow-hidden", className)} style={field}>
        {art}
        {clip && <span className="banner-scene banner-scene--card"><Clip name={clip} small play="hover" /></span>}
        {children && <div className="absolute inset-0">{children}</div>}
      </div>
    );
  }
  return (
    <div className={cn("page-shell grid gap-8 pt-6 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] md:items-end md:pt-10", className)}>
      <div className="order-2 md:order-1">{children}</div>
      <div className="field-host relative order-1 h-44 overflow-hidden rounded-3xl md:order-2 md:h-[300px]" style={field}>{art}{clip && <span className="banner-scene"><Clip name={clip} small={window.innerWidth < 700} /></span>}</div>
    </div>
  );
}
