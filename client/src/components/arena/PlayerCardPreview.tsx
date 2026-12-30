import { findGame } from "@shared/games";
import { Clip } from "@/components/arena/Clip";
import { GameField } from "@/components/arena/GameField";
import { clipForGame } from "@/lib/clips";
import { gameStyle } from "@/lib/gameTheme";

/** The player card a new account is filling in. It turns over to the colours of the game when one is picked. */
export function PlayerCardPreview({ handle, game, region, role }: { handle: string; game: string; region: string; role: string }) {
  const clip = clipForGame(game);
  return (
    <div className="pcard" data-tilt="10" key={game || "blank"} data-game={game || undefined} style={game ? gameStyle(game) : undefined}>
      <div className="pcard__art">
        <GameField game={game || null} />
        {clip && <span className="banner-scene"><Clip name={clip} small /></span>}
      </div>
      <div className="pcard__body">
        <p className="pcard__handle">{handle || "Your username"}</p>
        <p>{game ? findGame(game)?.name ?? game : "Pick your main game"}</p>
        <p>{[role, region].filter(Boolean).join(", ") || "Region and role"}</p>
      </div>
    </div>
  );
}
