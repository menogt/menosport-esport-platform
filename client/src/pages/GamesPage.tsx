import { Link } from "wouter";
import { ArrowUpRight, Gamepad2, Radio, Trophy, Users } from "lucide-react";
import PublicLayout from "@/components/site/PublicLayout";
import { EmptyState, ErrorNotice, PageHeading, SkeletonBlock } from "@/components/site/Primitives";
import GameHeaderBanner, { gameAccent } from "@/components/GameHeaderBanner";
import { GameThumb } from "@/components/GameThumb";
import { StatusPill } from "@/components/StatusPill";
import { trpc } from "@/lib/trpc";

/** `/games` — every supported title with live tournament and roster counts from `games.list()`. */
export default function GamesPage() {
  const games = trpc.games.list.useQuery();

  return (
    <PublicLayout>
      <div className="page-shell py-12 md:py-16">
        <PageHeading
          eyebrow="Game hubs"
          title="Pick your arena."
          description="Every title on the circuit has its own hub: open tournaments, the leaderboard, top organisations, recent results, and the clips that came out of them."
          action={{ label: "Browse tournaments", href: "/tournaments" }}
        />

        <div className="mt-10">
          {games.isLoading ? (
            <div className="grid gap-5 sm:grid-cols-2">
              {Array.from({ length: 4 }, (_, index) => <SkeletonBlock key={index} className="aspect-[16/11]" />)}
            </div>
          ) : games.error ? (
            <ErrorNotice message={games.error.message} />
          ) : !games.data?.length ? (
            <EmptyState icon={Gamepad2} title="No games are configured yet" description="Titles appear here as soon as they are added to the shared catalog." />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2">
              {games.data.map(game => {
                const accent = gameAccent(game.slug);
                return (
                  <Link key={game.slug} href={`/games/${game.slug}`} className="group flex flex-col overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] transition-colors hover:border-lime-300/40">
                    <GameHeaderBanner game={game.slug} variant="card">
                      <div className="flex h-full flex-col justify-between p-5">
                        <div className="flex items-start justify-between gap-3">
                          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/40 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.16em] text-white/70">
                            <GameThumb game={game.slug} /> {game.genre} · {game.platform}
                          </span>
                          {game.liveCount > 0 && <StatusPill status="live" label={`${game.liveCount} live`} />}
                        </div>
                        <div className="flex items-end justify-between gap-3">
                          <div>
                            <p className="font-mono text-[10px] uppercase tracking-[0.2em]" style={{ color: accent }}>{game.publisher}</p>
                            <h2 className="mt-1 font-display text-3xl font-semibold tracking-[-0.05em] text-white md:text-4xl">{game.name}</h2>
                          </div>
                          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/15 bg-black/40 text-white transition-transform group-hover:-translate-y-0.5 group-hover:border-lime-300/60 group-hover:text-lime-300"><ArrowUpRight size={16} /></span>
                        </div>
                      </div>
                    </GameHeaderBanner>
                    <div className="flex flex-1 flex-col p-5">
                      <p className="text-sm leading-6 text-white/55">{game.tagline}</p>
                      <div className="mt-5 grid grid-cols-3 gap-3 border-t border-white/10 pt-4">
                        <div>
                          <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-white/35">Tournaments</p>
                          <p className="mt-1 inline-flex items-center gap-1.5 font-display text-xl text-white"><Trophy className="h-4 w-4 text-lime-300" />{game.tournamentCount}</p>
                        </div>
                        <div>
                          <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-white/35">Teams</p>
                          <p className="mt-1 inline-flex items-center gap-1.5 font-display text-xl text-white"><Users className="h-4 w-4 text-white/40" />{game.teamCount}</p>
                        </div>
                        <div>
                          <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-white/35">Live now</p>
                          <p className="mt-1 inline-flex items-center gap-1.5 font-display text-xl text-white"><Radio className="h-4 w-4 text-white/40" />{game.liveCount}</p>
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <p className="mt-8 font-mono text-[9px] uppercase tracking-[0.16em] text-white/30">Header artwork slots are placeholders until licensed or original art is supplied. No third-party game marks are used.</p>
      </div>
    </PublicLayout>
  );
}
