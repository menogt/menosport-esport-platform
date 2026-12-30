import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { Plus, Search, Trophy, X } from "lucide-react";
import { FORMAT_LABELS, TOURNAMENT_FORMATS, TOURNAMENT_STATUS_LABELS, type TournamentFormat, type TournamentStatus } from "@shared/arena";
import { useAuth } from "@/_core/hooks/useAuth";
import PublicLayout from "@/components/site/PublicLayout";
import { EmptyState, FilterChip, ErrorNotice, PageHeading, SkeletonBlock } from "@/components/site/Primitives";
import { GameSelect } from "@/components/GameSelect";
import { TournamentCard } from "@/components/cards/TournamentCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { DealGrid } from "@/fx/DealGrid";

const STATUS_CHIPS: Array<{ value: TournamentStatus | ""; label: string }> = [
  { value: "", label: "All" },
  { value: "live", label: "Live" },
  { value: "registration", label: "Registration" },
  { value: "checkin", label: "Check-in" },
  { value: "completed", label: "Completed" },
];

const isStatus = (value: string | null): value is TournamentStatus => Boolean(value) && value! in TOURNAMENT_STATUS_LABELS;
const isFormat = (value: string | null): value is TournamentFormat => Boolean(value) && (TOURNAMENT_FORMATS as readonly string[]).includes(value!);

function initialFilters(path: string) {
  const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const statusParam = params.get("status");
  return {
    status: path.startsWith("/tournaments/live") ? ("live" as TournamentStatus) : isStatus(statusParam) ? statusParam : ("" as const),
    game: params.get("game") ?? "",
    format: isFormat(params.get("format")) ? (params.get("format") as TournamentFormat) : ("" as const),
    search: params.get("q") ?? "",
  };
}

const selectClass = "h-10 rounded-md border border-white/10 bg-arena-bg px-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-brand-300/60 [&>option]:bg-arena-panel";

export default function TournamentsPage() {
  const [location] = useLocation();
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [filters, setFilters] = useState(() => initialFilters(location));
  const [search, setSearch] = useState(filters.search);

  // Re-apply the live preset when navigating between /tournaments and /tournaments/live.
  useEffect(() => {
    setFilters(current => {
      const wantsLive = location.startsWith("/tournaments/live");
      if (wantsLive && current.status !== "live") return { ...current, status: "live" };
      return current;
    });
  }, [location]);

  useEffect(() => {
    const handle = window.setTimeout(() => setFilters(current => (current.search === search.trim() ? current : { ...current, search: search.trim() })), 300);
    return () => window.clearTimeout(handle);
  }, [search]);

  const filtering = Boolean(filters.status || filters.game || filters.format || filters.search);
  const listInput = useMemo(() => ({
    game: filters.game || undefined,
    status: filters.status || undefined,
    format: filters.format || undefined,
    search: filters.search || undefined,
    limit: 60,
  }), [filters]);
  const list = trpc.tournaments.list.useQuery(listInput, { placeholderData: previous => previous });
  const rows = list.data ?? [];

  const clearFilters = () => {
    setSearch("");
    setFilters({ status: "", game: "", format: "", search: "" });
  };

  return (
    <PublicLayout>
      <div className="page-shell pb-24 pt-10 md:pt-14">
        <PageHeading
          title={<>Every bracket, one arena.</>}
          description="Browse open registrations, follow live brackets, and look back at finished ones."
          action={
            authLoading ? null : isAuthenticated ? (
              <Button asChild className="h-11 rounded-xl bg-brand-300 px-5 font-semibold text-ink hover:bg-brand-200">
                <Link href="/tournaments/new"><Plus className="mr-2 h-4 w-4" /> Create tournament</Link>
              </Button>
            ) : (
              <Button asChild variant="outline" className="h-11 rounded-xl border-white/15 bg-white/[0.04] text-white hover:bg-white/[0.08]">
                <Link href="/login">Sign in to organize</Link>
              </Button>
            )
          }
        />

        {/* Filters */}
        <section className="mt-10 rounded-3xl bg-arena-panel p-4 md:p-5">
          <div className="flex flex-wrap items-center gap-2">
            {STATUS_CHIPS.map(chip => (
              <FilterChip key={chip.value || "all"} active={filters.status === chip.value} onClick={() => setFilters(current => ({ ...current, status: chip.value }))}>
                {chip.value === "live" && <span className="mr-1.5 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-current align-middle" />}
                {chip.label}
              </FilterChip>
            ))}
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
            <label className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/65" />
              <Input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search tournaments" aria-label="Search tournaments" className="h-10 border-white/10 bg-arena-bg pl-9 text-white placeholder:text-white/65" />
            </label>
            <GameSelect allowAny value={filters.game} onChange={game => setFilters(current => ({ ...current, game }))} className="mt-0 h-10" />
            <select aria-label="Format" value={filters.format} onChange={event => setFilters(current => ({ ...current, format: event.target.value as TournamentFormat | "" }))} className={selectClass}>
              <option value="">All formats</option>
              {TOURNAMENT_FORMATS.map(format => <option key={format} value={format}>{FORMAT_LABELS[format]}</option>)}
            </select>
            <Button type="button" variant="ghost" onClick={clearFilters} disabled={!filtering && !search} className="h-10 text-white/65 hover:bg-white/[0.06] hover:text-white">
              <X className="mr-1.5 h-4 w-4" /> Clear
            </Button>
          </div>
        </section>

        {/* Results */}
        <section className="mt-8">
          <div className="flex items-center justify-between text-sm text-white/70">
            <span>{list.isLoading ? "Loading" : `${rows.length} tournament${rows.length === 1 ? "" : "s"}`}{filters.status ? `, ${TOURNAMENT_STATUS_LABELS[filters.status].toLowerCase()}` : ""}</span>
            {list.isFetching && !list.isLoading && <span className="text-brand-300/70">Refreshing</span>}
          </div>
          {list.isError && <ErrorNotice message={list.error.message || "Tournaments could not be loaded."} className="mt-4" />}
          <div className="mt-4 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {list.isLoading && Array.from({ length: 6 }).map((_, index) => <SkeletonBlock key={index} className="h-[300px] rounded-3xl" />)}
          </div>
          {rows.length > 0 && (
            <DealGrid className="grid gap-5 md:grid-cols-2 xl:grid-cols-3" deal={JSON.stringify(filters)}>
              {rows.map(tournament => <TournamentCard key={tournament.id} tournament={tournament} />)}
            </DealGrid>
          )}
          {!list.isLoading && !list.isError && rows.length === 0 && (
            <EmptyState
              icon={Trophy}
              title={filtering ? "No tournaments match these filters" : "No tournaments yet"}
              description={filtering ? "Try a different status, game, or format." : "Be the first to open a bracket in the arena."}
              className="mt-4"
              action={
                filtering ? (
                  <Button variant="outline" onClick={clearFilters} className="border-white/15 bg-white/[0.04] text-white hover:bg-white/[0.08]">Clear filters</Button>
                ) : isAuthenticated ? (
                  <Button asChild className="bg-brand-300 text-ink hover:bg-brand-200"><Link href="/tournaments/new">Create tournament</Link></Button>
                ) : (
                  <Button asChild variant="outline" className="border-white/15 bg-white/[0.04] text-white hover:bg-white/[0.08]"><Link href="/login">Sign in to organize</Link></Button>
                )
              }
            />
          )}
        </section>
      </div>
    </PublicLayout>
  );
}
