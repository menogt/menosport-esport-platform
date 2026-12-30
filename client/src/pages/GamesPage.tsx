import { Link } from "wouter";
import { GAMES } from "@shared/games";
import PublicLayout from "@/components/site/PublicLayout";
import { PageHeading } from "@/components/site/Primitives";
import { GameArt } from "@/components/arena/GameArt";
import { gameStyle } from "@/lib/gameTheme";
import { trpc } from "@/lib/trpc";
import { DealGrid } from "@/fx/DealGrid";

const count = (value: number, noun: string) => `${value} ${noun}${value === 1 ? "" : "s"}`;

/** `/games`: every supported title. The catalog is static, so posters show at once and counts fill in from `games.list()`. */
export default function GamesPage() {
  const games = trpc.games.list.useQuery();
  const counts = new Map((games.data ?? []).map(game => [game.slug as string, game]));

  return (
    <PublicLayout>
      <div className="page-shell py-12 md:py-16">
        <PageHeading
          title="Pick your game"
          description="Each game has its own hub with open tournaments, team rankings, recent results and clips."
          action={{ label: "All tournaments", href: "/tournaments" }}
        />
        <DealGrid className="posters mt-10">
          {GAMES.map(game => {
            const live = counts.get(game.slug);
            return (
              <Link key={game.slug} href={`/games/${game.slug}`} data-tilt="" className="poster field-host" style={gameStyle(game.slug)}>
                <GameArt game={game.slug} play="hover" />
                <h3>{game.name}</h3>
                <p>{game.genre} on {game.platform === "PC" ? "PC" : game.platform.toLowerCase()}, {game.teamSize} a side</p>
                <p className="!mt-1">{live ? `${count(live.tournamentCount, "tournament")}, ${count(live.teamCount, "team")}${live.liveCount ? `, ${live.liveCount} live` : ""}` : games.isError ? "Counts are unavailable right now" : "\u00a0"}</p>
              </Link>
            );
          })}
        </DealGrid>
      </div>
    </PublicLayout>
  );
}
