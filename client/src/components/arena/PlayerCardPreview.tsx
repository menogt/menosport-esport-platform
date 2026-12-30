import { findGame } from "@shared/games";
import { GameArt } from "@/components/arena/GameArt";
import { gameStyle } from "@/lib/gameTheme";

/** The player card a new account is filling in. It turns over to the colours of the game when one is picked. */
export function PlayerCardPreview({ handle, game, region, role }: { handle: string; game: string; region: string; role: string }) {
  return (
    <div className="pcard" data-tilt="10" key={game || "blank"} data-game={game || undefined} style={game ? gameStyle(game) : undefined}>
      <div className="pcard__art">
        <GameArt game={game || null} play="visible" />
      </div>
      <div className="pcard__body">
        <p className="pcard__handle">{handle || "Your username"}</p>
        <p>{game ? findGame(game)?.name ?? game : "Pick your main game"}</p>
        <p>{[role, region].filter(Boolean).join(", ") || "Region and role"}</p>
      </div>
    </div>
  );
}
