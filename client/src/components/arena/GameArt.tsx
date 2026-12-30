import { Clip } from "@/components/arena/Clip";
import { GameField } from "@/components/arena/GameField";
import { clipForGame, clipPoster } from "@/lib/clips";
import { cn } from "@/lib/utils";

/**
 * The picture for a game: a frame of its clip, which can also play on hover or while it is
 * on screen. Fills its box. A game without a clip gets its diagram on its own colour.
 */
export function GameArt({ game, play, small = true, className }: { game: string | null | undefined; play?: "visible" | "hover"; small?: boolean; className?: string }) {
  const clip = clipForGame(game);
  const fill = cn("game-art", className);
  if (!clip) return <GameField game={game} className={fill} />;
  if (!play) return <img src={clipPoster(clip)} alt="" loading="lazy" decoding="async" className={fill} />;
  return <Clip name={clip} small={small} play={play} className={fill} />;
}
