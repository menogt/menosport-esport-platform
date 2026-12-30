import { Link, useLocation } from "wouter";
import { toast } from "sonner";
import { ArrowLeft, CalendarClock, Radio, Share2, Trophy, Users } from "lucide-react";
import { FORMAT_LABELS, formatCents } from "@shared/arena";
import { findGame } from "@shared/games";
import PublicLayout from "@/components/site/PublicLayout";
import { EmptyState, ErrorNotice, Panel, SkeletonBlock, Stat } from "@/components/site/Primitives";
import BracketView, { BracketLegend } from "@/components/BracketView";
import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { useRealtimeTables } from "@/hooks/useRealtimeTables";
import { trpc } from "@/lib/trpc";
import { SliceText } from "@/fx/SliceText";

/** Parses the tournament id from a `/brackets/:id` path. Exported for tests. */
export function getTournamentIdFromPath(path: string) {
  const parsedId = Number(path.split("/").pop());
  return Number.isInteger(parsedId) && parsedId > 0 ? parsedId : null;
}

export default function BracketPage() {
  const [location] = useLocation();
  const tournamentId = getTournamentIdFromPath(location);

  if (!tournamentId) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-3xl px-4 py-24 sm:px-6">
          <EmptyState icon={Trophy} title="Bracket not found" description="Use a valid tournament link to open a live bracket." action={<Button asChild className="bg-brand-300 text-ink hover:bg-brand-200"><Link href="/tournaments">Browse tournaments</Link></Button>} />
        </div>
      </PublicLayout>
    );
  }

  return <Bracket tournamentId={tournamentId} />;
}

function Bracket({ tournamentId }: { tournamentId: number }) {
  const utils = trpc.useUtils();
  const tournamentQuery = trpc.tournaments.byId.useQuery({ tournamentId });
  const matchesQuery = trpc.matches.byTournament.useQuery({ tournamentId });

  useRealtimeTables([{ table: "matches", filter: `tournament_id=eq.${tournamentId}` }], () => {
    void utils.matches.byTournament.invalidate({ tournamentId });
    void utils.tournaments.byId.invalidate({ tournamentId });
  });

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: tournamentQuery.data?.name ?? "Bracket", url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success("Link copied", { description: url });
    } catch {
      toast.error("Could not share", { description: "Copy the address bar URL instead." });
    }
  };

  if (tournamentQuery.isLoading || matchesQuery.isLoading) {
    return (
      <PublicLayout>
        <div className="page-shell space-y-6 py-10 ">
          <SkeletonBlock className="h-10 w-1/2" />
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{Array.from({ length: 4 }).map((_, index) => <SkeletonBlock key={index} className="h-24" />)}</div>
          <SkeletonBlock className="h-[420px]" />
        </div>
      </PublicLayout>
    );
  }
  if (tournamentQuery.isError || matchesQuery.isError) {
    const notFound = tournamentQuery.error?.data?.code === "NOT_FOUND";
    return (
      <PublicLayout>
        <div className="mx-auto max-w-3xl px-4 py-24 sm:px-6">
          {notFound ? (
            <EmptyState icon={Trophy} title="Tournament not found" description={`No tournament exists for #${tournamentId}.`} action={<Button asChild className="bg-brand-300 text-ink hover:bg-brand-200"><Link href="/tournaments">Browse tournaments</Link></Button>} />
          ) : (
            <ErrorNotice message={tournamentQuery.error?.message || matchesQuery.error?.message || "We could not sync this tournament right now. Try again in a moment."} />
          )}
        </div>
      </PublicLayout>
    );
  }
  if (!tournamentQuery.data) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-3xl px-4 py-24 sm:px-6">
          <EmptyState icon={Trophy} title="Tournament not found" description={`No tournament exists for #${tournamentId}.`} action={<Button asChild className="bg-brand-300 text-ink hover:bg-brand-200"><Link href="/tournaments">Browse tournaments</Link></Button>} />
        </div>
      </PublicLayout>
    );
  }

  const tournament = tournamentQuery.data;
  const matches = matchesQuery.data ?? [];
  const game = findGame(tournament.game);
  const liveMatches = matches.filter(match => match.status === "live").length;
  const completedMatches = matches.filter(match => match.status === "completed").length;
  const myTeamId = tournament.viewer?.registration?.teamId ?? null;

  return (
    <PublicLayout>
      <div className="page-shell space-y-7 py-8 text-white ">
        <Link href={`/tournaments/${tournament.id}`} className="inline-flex items-center gap-2 text-xs text-white/70 hover:text-white"><ArrowLeft className="h-3.5 w-3.5" /> Back to tournament</Link>

        <header className="flex flex-col justify-between gap-6 border-b border-white/[0.08] pb-7 lg:flex-row lg:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill status={tournament.status} />
              <span className="text-sm text-white/80">{game?.name ?? tournament.game}</span>
            </div>
            <h1 className="mt-4 text-5xl font-extrabold leading-[0.92] md:text-6xl"><SliceText whenVisible>{tournament.name}</SliceText></h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-white/70">{FORMAT_LABELS[tournament.format]}, best of {tournament.bestOf}. The bracket updates as results are confirmed.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => void share()} className="border-white/10 bg-white/[0.04] text-white/75 hover:bg-white/[0.08]"><Share2 className="mr-2 h-4 w-4" /> Share</Button>
            <Button asChild className="bg-brand-300 text-ink hover:bg-brand-200"><Link href={`/tournaments/${tournament.id}#schedule`}>Schedule</Link></Button>
          </div>
        </header>

        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Stat label="Prize pool" value={formatCents(tournament.prize.totalCents)} hint={<span className="inline-flex items-center gap-1"><Trophy className="h-3 w-3" /> {tournament.prize.placements.length} placements paid</span>} />
          <Stat label="Teams" value={`${tournament.registeredCount} / ${tournament.maxTeams}`} hint={<span className="inline-flex items-center gap-1"><Users className="h-3 w-3" /> {tournament.checkedInCount} checked in</span>} />
          <Stat label="Starts" value={new Date(tournament.startsAt).toLocaleString([], { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })} hint={<span className="inline-flex items-center gap-1"><CalendarClock className="h-3 w-3" /> {completedMatches} of {matches.length} matches played</span>} />
          <Stat label="Live matches" value={<span className={liveMatches ? "text-live" : undefined}>{liveMatches}</span>} hint={<span className="inline-flex items-center gap-1"><Radio className="h-3 w-3" /> Realtime</span>} />
        </div>

        <Panel title="Bracket" action={<div className="hidden md:block"><BracketLegend /></div>}>
          <div className="mb-5 md:hidden"><BracketLegend /></div>
          <BracketView matches={matches} format={tournament.format} highlightTeamId={myTeamId} />
        </Panel>
      </div>
    </PublicLayout>
  );
}
