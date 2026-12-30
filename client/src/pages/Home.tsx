import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { Check } from "lucide-react";
import { FORMAT_LABELS, TOURNAMENT_STATUS_LABELS, formatCents, ordinal, type TournamentStatus } from "@shared/arena";
import { findGame } from "@shared/games";
import { useAuth } from "@/_core/hooks/useAuth";
import { LogoMark } from "@/components/Logo";
import { SiteFooter, SiteHeader } from "@/components/site/PublicLayout";
import { ErrorNotice, SkeletonBlock } from "@/components/site/Primitives";
import { Clip } from "@/components/arena/Clip";
import { GameArt } from "@/components/arena/GameArt";
import { GameWorlds } from "@/components/arena/GameWorlds";
import { HeroBracket } from "@/components/arena/HeroBracket";
import { SlotMeter } from "@/components/arena/SlotMeter";
import { TournamentPath, type PathStep } from "@/components/arena/TournamentPath";
import { CountUp } from "@/fx/CountUp";
import { useFlap } from "@/fx/deal";
import { reducedMotion, whenSeen } from "@/fx/motion";
import { SliceText } from "@/fx/SliceText";
import { useHeroParallax } from "@/fx/useHeroParallax";
import { gameStyle } from "@/lib/gameTheme";
import { trpc } from "@/lib/trpc";

const count = (value: number, one: string, many = `${one}s`) => `${value} ${value === 1 ? one : many}`;

function Hero() {
  const ref = useRef<HTMLElement>(null);
  useHeroParallax(ref);
  return (
    <section className="hero" ref={ref}>
      <div className="hero__scene" aria-hidden="true"><Clip name="zone" small={window.innerWidth < 700} /></div>
      <div className="page-shell">
        <div className="hero__intro">
          <h1><span className="hero__line hero__line--home"><SliceText whenVisible>Win your half.</SliceText></span><span className="hero__line hero__line--away"><SliceText whenVisible delay={140}>Take the bracket.</SliceText></span></h1>
          <div className="hero__side">
            <p>Meno Arena runs esports tournaments from the first sign-up to the final payout. Enter with your team, play your matches, and watch the bracket move.</p>
            <div className="hero__actions">
              <Link href="/tournaments" className="btn btn--main">Find a tournament</Link>
              <Link href="/tournaments/new" className="btn btn--line">Run your own</Link>
            </div>
          </div>
        </div>
        <HeroBracket />
      </div>
    </section>
  );
}

const FIXTURE_ACTION: Partial<Record<TournamentStatus, string>> = { registration: "Register", checkin: "Check in", live: "Follow live" };

function Fixtures() {
  const featured = trpc.tournaments.featured.useQuery();
  const rows = (featured.data ?? []).slice(0, 5);
  const list = useFlap<HTMLUListElement>([rows.length]);
  return (
    <section className="band" id="tournaments">
      <div className="page-shell">
        <div className="band__head">
          <h2><SliceText whenVisible>On the schedule</SliceText></h2>
          <div className="flex flex-wrap gap-6">
            <Link className="text-link" href="/tournaments/live">Live now</Link>
            <Link className="text-link" href="/tournaments">All tournaments</Link>
          </div>
        </div>
        {featured.isError && <ErrorNotice message="The schedule could not be loaded. Refresh the page to try again." />}
        {featured.isLoading && <div className="grid gap-3">{Array.from({ length: 4 }, (_, index) => <SkeletonBlock key={index} className="h-[104px]" />)}</div>}
        {featured.isSuccess && rows.length === 0 && <p className="text-white/70">Nothing is open right now. <Link href="/tournaments/new" className="text-link">Start a tournament</Link></p>}
        {rows.length > 0 && (
          <ul className="fixtures" ref={list}>
            {rows.map(row => {
              const starts = new Date(row.startsAt);
              return (
                <li className="fixture field-host" key={row.id} style={gameStyle(row.game)}>
                  <time className="fixture__date" dateTime={starts.toISOString()}><b>{starts.getDate()}</b><span>{starts.toLocaleDateString([], { month: "long" })}</span></time>
                  <span className="fixture__art" style={{ background: "var(--game-field)" }}><GameArt game={row.game} /></span>
                  <div className="min-w-0">
                    <h3><Link href={`/tournaments/${row.id}`}>{row.name}</Link></h3>
                    <p>{row.status === "live" ? <span className="live-tag mr-2">Live</span> : `${TOURNAMENT_STATUS_LABELS[row.status]}. `}{findGame(row.game)?.name ?? row.game}, {FORMAT_LABELS[row.format].toLowerCase()}</p>
                  </div>
                  <SlotMeter taken={row.registeredCount} total={row.maxTeams} />
                  <div className="fixture__prize">{formatCents(row.prizeBreakdown?.totalCents ?? row.prizePoolCents)}<small>{row.entryFeeCents ? `${formatCents(row.entryFeeCents)} entry` : "Free entry"}</small></div>
                  <span className={`fixture__cta btn btn--sm ${row.status === "registration" ? "btn--main" : "btn--line"}`} aria-hidden="true">{FIXTURE_ACTION[row.status] ?? "Open"}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

function HowItRuns() {
  const featured = trpc.tournaments.featured.useQuery();
  const example = featured.data?.find(row => row.status === "registration") ?? featured.data?.[0];
  const placements = (featured.data?.find(row => (row.prizeBreakdown?.placements.length ?? 0) > 1) ?? example)?.prizeBreakdown?.placements.slice(0, 3) ?? [];

  const steps: PathStep[] = [
    {
      title: "Enter your team",
      body: "Slots, entry fee and prize split are public before you commit. Your captain registers the roster and accepts the rules.",
      proof: example ? <SlotMeter className="w-full max-w-[320px]" taken={example.registeredCount} total={example.maxTeams} /> : null,
    },
    {
      title: "Check in",
      body: "A window opens before the start. Check in so the organizer can draw the bracket from teams that turned up.",
      proof: <span className="proof__chip proof__chip--main"><Check size={18} /> Your team is checked in</span>,
    },
    {
      title: "Play your match",
      body: "Every match has its own room with the schedule, both rosters and the stream.",
      proof: <><span className="proof__chip proof__chip--home">Your team</span><span>against</span><span className="proof__chip proof__chip--away">Their team</span></>,
    },
    {
      title: "Both captains sign off",
      body: "One captain reports the score with a screenshot and the other confirms it. If they disagree, an admin reviews the evidence.",
      proof: <><span className="proof__chip">You report 2 : 1</span><span className="proof__chip proof__chip--main"><Check size={18} /> They confirm</span></>,
    },
    {
      title: "Move up, or get paid",
      body: "The winner drops into the next match straight away. At the end, the pool is split by where each team finished.",
      proof: placements.map(row => <span key={row.placement} className={`proof__chip ${row.placement === 1 ? "proof__chip--main" : ""}`}>{ordinal(row.placement)} {formatCents(row.amountCents)}</span>),
    },
  ];

  return (
    <section className="band band--deep" id="how-it-works">
      <div className="page-shell">
        <div className="band__head"><h2><SliceText whenVisible>How a tournament runs</SliceText></h2></div>
        <TournamentPath steps={steps} />
      </div>
    </section>
  );
}

function Games() {
  const games = trpc.games.list.useQuery();
  return <GameWorlds games={new Map((games.data ?? []).map(game => [game.slug as string, game]))} />;
}

function ClanStandings() {
  const leaderboard = trpc.clans.leaderboard.useQuery({ limit: 5 });
  const platform = trpc.analytics.platform.useQuery();
  const rows = leaderboard.data ?? [];
  const totals = platform.data;
  const list = useFlap<HTMLOListElement>([rows.length]);
  return (
    <section className="band band--deep" id="clans">
      <div className="page-shell">
        <div className="band__head">
          <div>
            <h2><SliceText whenVisible>Clan standings</SliceText></h2>
            {totals && <p>{count(totals.players, "player")}, {count(totals.teams, "team")} and {count(totals.clans, "clan")} are on the platform today.</p>}
          </div>
          <Link className="text-link" href="/clans">Full standings</Link>
        </div>
        {leaderboard.isError && <ErrorNotice message="The standings could not be loaded. Refresh the page to try again." />}
        {leaderboard.isLoading && <div className="grid gap-3">{Array.from({ length: 4 }, (_, index) => <SkeletonBlock key={index} className="h-[84px]" />)}</div>}
        <ol className="ranks" ref={list}>
          {rows.map(clan => (
            <li key={clan.id}>
              <Link href={`/clans/${clan.id}`} className="rank">
                <span className="rank__no">{clan.rank}</span>
                <span className="rank__name">{clan.name}<small>{clan.tag}, {clan.region ?? "Global"}</small></span>
                <span className="rank__form"><div aria-hidden="true"><i style={{ width: `${clan.stats.winRate}%` }} /></div>{clan.stats.wins} won, {clan.stats.losses} lost</span>
                <span className="rank__num"><CountUp value={clan.trophies} /><small>{clan.trophies === 1 ? "trophy" : "trophies"}</small></span>
                <span className="rank__num rank__num--earned"><CountUp value={formatCents(clan.prizeEarningsCents)} /><small>earned</small></span>
              </Link>
            </li>
          ))}
        </ol>
        <Partner />
      </div>
    </section>
  );
}

function Partner() {
  const partner = trpc.sponsors.featured.useQuery({ placement: "landing" }).data?.[0];
  return (
    <div className="partner mt-10">
      {partner ? <span>Presented by <strong>{partner.name}</strong></span> : <span>Put your brand inside live brackets.</span>}
      <Link href="/sponsors" className="text-link">Sponsor a tournament</Link>
    </div>
  );
}

function LastSlot() {
  const { isAuthenticated } = useAuth();
  const ref = useRef<HTMLElement>(null);
  const [locked, setLocked] = useState(reducedMotion);
  useEffect(() => (locked || !ref.current ? undefined : whenSeen(ref.current, () => setLocked(true), "0px 0px -40% 0px")), [locked]);
  return (
    <section className="last-slot" ref={ref} data-locked={locked}>
      <LogoMark className="last-slot__mask" />
      <div className="page-shell last-slot__inner">
        <h2>There is still a slot with your name on it.</h2>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M8 5V95M8 50H100" /></svg>
        <div className="last-slot__slot">
          <p>{isAuthenticated ? "Finish your player card so captains can find you and invite you." : "Create a player card, join a team or start one, and enter your first bracket."}</p>
          {isAuthenticated ? <Link href="/profile" className="btn btn--main">Open your profile</Link> : <Link href="/register" className="btn btn--main">Create an account</Link>}
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <div className="app-shell">
      <SiteHeader />
      <main className="page-enter">
        <Hero />
        <Fixtures />
        <HowItRuns />
        <Games />
        <ClanStandings />
        <LastSlot />
      </main>
      <SiteFooter />
    </div>
  );
}
