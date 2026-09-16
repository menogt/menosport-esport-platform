import { useDeferredValue, useState } from "react";
import { Link } from "wouter";
import { Search, Users } from "lucide-react";
import PublicLayout from "@/components/site/PublicLayout";
import { EmptyState, ErrorNotice, PageHeading, SkeletonBlock } from "@/components/site/Primitives";
import { TeamCard } from "@/components/cards/TeamCard";
import { GameSelect } from "@/components/GameSelect";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { REGIONS, selectClass } from "@/components/orgs/OrgShared";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";

export default function TeamsPage() {
  const { isAuthenticated, loading } = useAuth();
  const [game, setGame] = useState("");
  const [region, setRegion] = useState("");
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search.trim());

  const teamsQuery = trpc.teams.list.useQuery({ game: game || undefined, region: region || undefined, search: deferredSearch || undefined, limit: 120 }, { placeholderData: previous => previous });
  const teams = teamsQuery.data ?? [];
  const hasFilters = Boolean(game || region || deferredSearch);

  return (
    <PublicLayout>
      <div className="page-shell py-12 md:py-16">
        <PageHeading
          eyebrow="Team directory"
          title={<>Rosters on the <span className="text-lime-300">circuit.</span></>}
          description="Every registered team across the Meno Arena games, with live win records and clan affiliation. Open a team to see its lineup, recent results, and tournament history."
          action={!loading && isAuthenticated ? { label: "Manage my teams", href: "/dashboard/team" } : { label: "Sign in to create a team", href: "/login" }}
        />

        <div className="mt-10 grid gap-3 rounded-3xl border border-white/10 bg-white/[0.03] p-4 md:grid-cols-[1.4fr_1fr_1fr]">
          <label className="block">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">Search</span>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 mt-1 h-4 w-4 -translate-y-1/2 text-white/30" />
              <Input value={search} onChange={event => setSearch(event.target.value)} placeholder="Team name or tag" className="mt-2 border-white/10 bg-white/[0.04] pl-9 text-white placeholder:text-white/25" />
            </div>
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
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">{teamsQuery.isLoading ? "Loading teams" : `${teams.length} team${teams.length === 1 ? "" : "s"}${hasFilters ? " matching" : ""}`}</p>
          {hasFilters && <Button variant="ghost" size="sm" onClick={() => { setGame(""); setRegion(""); setSearch(""); }} className="text-xs text-white/50 hover:text-white">Clear filters</Button>}
        </div>

        <div className="mt-4">
          {teamsQuery.error ? (
            <ErrorNotice message={teamsQuery.error.message} />
          ) : teamsQuery.isLoading ? (
            <div className="grid gap-3 md:grid-cols-2">{Array.from({ length: 6 }).map((_, index) => <SkeletonBlock key={index} className="h-24" />)}</div>
          ) : teams.length ? (
            <div className="grid gap-3 md:grid-cols-2">
              {teams.map(team => <TeamCard key={team.id} team={team} href={`/teams/${team.id}`} />)}
            </div>
          ) : (
            <EmptyState
              icon={Users}
              title={hasFilters ? "No teams match those filters." : "No teams registered yet."}
              description={hasFilters ? "Try a different game or region, or clear the search." : "Be the first roster on the board."}
              action={isAuthenticated ? <Button asChild className="bg-lime-300 text-black hover:bg-lime-200"><Link href="/dashboard/team">Create a team</Link></Button> : <Button asChild className="bg-lime-300 text-black hover:bg-lime-200"><Link href="/login">Sign in to create a team</Link></Button>}
            />
          )}
        </div>
      </div>
    </PublicLayout>
  );
}
