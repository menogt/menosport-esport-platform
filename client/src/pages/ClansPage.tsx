import { useDeferredValue, useState } from "react";
import { Link } from "wouter";
import { BadgeCheck, Heart, Search, Shield, Trophy } from "lucide-react";
import { formatCents } from "@shared/arena";
import PublicLayout from "@/components/site/PublicLayout";
import { EmptyState, ErrorNotice, PageHeading, SkeletonBlock } from "@/components/site/Primitives";
import { ClanCard, ClanEmblem } from "@/components/cards/ClanCard";
import { GameSelect } from "@/components/GameSelect";
import { GameThumb } from "@/components/GameThumb";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { REGIONS, compactNumber, selectClass } from "@/components/orgs/OrgShared";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { cn } from "@/lib/utils";

type ClanSort = "trophies" | "earnings" | "followers" | "region" | "newest";
const SORTS: Array<{ value: ClanSort; label: string }> = [
  { value: "trophies", label: "Most trophies" },
  { value: "earnings", label: "Highest earnings" },
  { value: "followers", label: "Most followers" },
  { value: "region", label: "By region" },
  { value: "newest", label: "Newest" },
];

export default function ClansPage() {
  const { isAuthenticated, loading } = useAuth();
  const [view, setView] = useState<"directory" | "leaderboard">("directory");
  const [sort, setSort] = useState<ClanSort>("trophies");
  const [game, setGame] = useState("");
  const [region, setRegion] = useState("");
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search.trim());

  const input = { sort, game: game || undefined, region: region || undefined, search: deferredSearch || undefined, limit: 100 };
  const directoryQuery = trpc.clans.directory.useQuery(input, { enabled: view === "directory", placeholderData: previous => previous });
  const leaderboardQuery = trpc.clans.leaderboard.useQuery(input, { enabled: view === "leaderboard", placeholderData: previous => previous });
  const active = view === "directory" ? directoryQuery : leaderboardQuery;
  const hasFilters = Boolean(game || region || deferredSearch);
  const count = active.data?.length ?? 0;

  return (
    <PublicLayout>
      <div className="page-shell py-12 md:py-16">
        <PageHeading
          eyebrow="Clan directory"
          title={<>Organisations behind the <span className="text-lime-300">rosters.</span></>}
          description="Verified orgs, their teams across every title, prize earnings, and follower base. Switch to the leaderboard to see who leads the circuit."
          action={!loading && isAuthenticated ? { label: "Manage my clan", href: "/dashboard/clan" } : { label: "Sign in to found a clan", href: "/login" }}
        />

        <div className="mt-10 flex flex-wrap items-center gap-2">
          {(["directory", "leaderboard"] as const).map(option => (
            <button key={option} type="button" onClick={() => setView(option)} className={cn("rounded-full border px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.18em] transition-colors", view === option ? "border-lime-300 bg-lime-300 text-black" : "border-white/10 bg-white/[0.03] text-white/55 hover:border-white/25 hover:text-white")}>
              {option === "directory" ? "Directory" : "Leaderboard"}
            </button>
          ))}
        </div>

        <div className="mt-4 grid gap-3 rounded-3xl border border-white/10 bg-white/[0.03] p-4 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <label className="block">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">Search</span>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 mt-1 h-4 w-4 -translate-y-1/2 text-white/30" />
              <Input value={search} onChange={event => setSearch(event.target.value)} placeholder="Clan name or tag" className="mt-2 border-white/10 bg-white/[0.04] pl-9 text-white placeholder:text-white/25" />
            </div>
          </label>
          <label className="block">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">Sort</span>
            <select value={sort} onChange={event => setSort(event.target.value as ClanSort)} className={selectClass}>
              {SORTS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">Game</span>
            <GameSelect value={game} onChange={setGame} allowAny />
          </label>
          <label className="block">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">Region</span>
            <select value={region} onChange={event => setRegion(event.target.value)} className={selectClass}>
              <option value="">All regions</option>
              {REGIONS.map(code => <option key={code} value={code}>{code}</option>)}
            </select>
          </label>
        </div>

        <div className="mt-6 flex items-center justify-between gap-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">{active.isLoading ? "Loading clans" : `${count} clan${count === 1 ? "" : "s"}${hasFilters ? " matching" : ""}`}</p>
          {hasFilters && <Button variant="ghost" size="sm" onClick={() => { setGame(""); setRegion(""); setSearch(""); }} className="text-xs text-white/50 hover:text-white">Clear filters</Button>}
        </div>

        <div className="mt-4">
          {active.error ? (
            <ErrorNotice message={active.error.message} />
          ) : active.isLoading ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }).map((_, index) => <SkeletonBlock key={index} className="h-64" />)}</div>
          ) : !count ? (
            <EmptyState
              icon={Shield}
              title={hasFilters ? "No clans match those filters." : "No clans registered yet."}
              description={hasFilters ? "Try another game, region, or search term." : "Found the first organisation on the circuit."}
              action={isAuthenticated ? <Button asChild className="bg-lime-300 text-black hover:bg-lime-200"><Link href="/dashboard/clan">Create a clan</Link></Button> : <Button asChild className="bg-lime-300 text-black hover:bg-lime-200"><Link href="/login">Sign in to create a clan</Link></Button>}
            />
          ) : view === "directory" ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {(directoryQuery.data ?? []).map((clan, index) => <ClanCard key={clan.id} clan={clan} index={index} />)}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-3xl border border-white/10 bg-white/[0.03]">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 font-mono text-[9px] uppercase tracking-[0.2em] text-white/40">
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">Clan</th>
                    <th className="px-4 py-3">Region</th>
                    <th className="px-4 py-3">Rosters</th>
                    <th className="px-4 py-3 text-right">Record</th>
                    <th className="px-4 py-3 text-right">Trophies</th>
                    <th className="px-4 py-3 text-right">Earnings</th>
                    <th className="px-4 py-3 text-right">Followers</th>
                  </tr>
                </thead>
                <tbody>
                  {(leaderboardQuery.data ?? []).map((clan, index) => (
                    <tr key={clan.id} className="border-b border-white/[0.06] last:border-0 hover:bg-white/[0.03]">
                      <td className="px-4 py-3 font-mono text-xs font-bold text-white/50">{String(clan.rank).padStart(2, "0")}</td>
                      <td className="px-4 py-3">
                        <Link href={`/clans/${clan.tag}`} className="flex items-center gap-3">
                          <ClanEmblem clan={clan} size="sm" index={index} />
                          <span className="min-w-0">
                            <span className="flex items-center gap-1.5 font-display text-base font-semibold tracking-[-0.03em] text-white">{clan.name}{clan.verified && <BadgeCheck className="h-3.5 w-3.5 text-lime-300" aria-label="Verified" />}</span>
                            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/40">{clan.tag}</span>
                          </span>
                        </Link>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-white/60">{clan.region ?? "Global"}</td>
                      <td className="px-4 py-3"><span className="flex flex-wrap items-center gap-1">{clan.games.length ? clan.games.map(g => <GameThumb key={g} game={g} />) : <span className="font-mono text-[10px] text-white/35">—</span>}</span></td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-white/80">{clan.stats.wins}–{clan.stats.losses} <span className="text-white/35">({clan.stats.winRate}%)</span></td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-white/80"><span className="inline-flex items-center gap-1"><Trophy className="h-3 w-3 text-lime-300" />{clan.trophies}</span></td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-white/80">{formatCents(clan.prizeEarningsCents)}</td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-white/80"><span className="inline-flex items-center gap-1"><Heart className="h-3 w-3 text-white/40" />{compactNumber(clan.followerCount)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </PublicLayout>
  );
}
