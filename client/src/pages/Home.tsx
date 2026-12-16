import { Link } from "wouter";
import {
  ArrowUpRight,
  ChevronRight,
  CircleDot,
  Play,
  Shield,
  Trophy,
} from "lucide-react";
import { FORMAT_LABELS, TOURNAMENT_STATUS_LABELS, formatCents } from "@shared/arena";
import { GAMES } from "@shared/games";
import { Button } from "@/components/ui/button";
import { SiteHeader } from "@/components/site/PublicLayout";
import ParallaxHeroArt from "@/components/ParallaxHeroArt";
import ParallaxGameCard from "@/components/ParallaxGameCard";
import { ScrollReveal, ShimmerLine } from "@/components/VisualEffects";
import ArenaMotionDirector from "@/components/ArenaMotionDirector";
import { trpc } from "@/lib/trpc";

const CARD_ACCENTS = [
  { accent: "#d8ff62", art: "linear-gradient(135deg, #142b2b 0%, #0f1719 52%, #252b16 100%)" },
  { accent: "#89c7ff", art: "linear-gradient(135deg, #172748 0%, #121c2a 58%, #1c1b37 100%)" },
  { accent: "#ffab78", art: "linear-gradient(135deg, #302014 0%, #171819 58%, #342117 100%)" },
];

const GAME_TONES: Record<string, { tone: string; glyph: string }> = {
  valorant: { tone: "#d8ff62", glyph: "V" },
  "mobile-legends": { tone: "#89c7ff", glyph: "M" },
  "free-fire": { tone: "#ffab78", glyph: "F" },
  "cod-mobile": { tone: "#c4a8ff", glyph: "C" },
};

const CLAN_COLORS = ["#d8ff62", "#89c7ff", "#ffab78", "#c4a8ff"];

const fallbackLiveMatches = [
  { id: 1, a: "Astra Forge Valorant", b: "Kairo Seven Valorant", game: "Valorant", score: "1 — 1", status: "LIVE", progress: "78%" },
  { id: 2, a: "Orbit Syndicate MLBB", b: "Haven House", game: "Mobile Legends", score: "2 — 1", status: "COMPLETED", progress: "100%" },
  { id: 3, a: "Nox Division Valorant", b: "Hush Protocol", game: "Valorant", score: "1 — 2", status: "COMPLETED", progress: "100%" },
];

function SectionLabel({ children }: { children: string }) {
  return <p className="section-label">{children}</p>;
}

function Logo() {
  return (
    <Link href="/" className="brand-mark" aria-label="Meno Arena home">
      <span className="brand-mark__symbol"><span /></span>
      <span className="brand-mark__type">MENO<span>ARENA</span></span>
    </Link>
  );
}

function Hero() {
  return (
    <section className="hero-section">
      <ArenaMotionDirector />
      <div className="hero-grid" />
      <div className="hero-scanline" />
      <div className="hero-orb hero-orb--one" />
      <div className="hero-orb hero-orb--two" />
      <div className="hero-content page-shell">
          <div className="hero-copy">
          <div data-hero-intro className="eyebrow"><span className="eyebrow-dot" /> The competitive layer for everyone</div>
          <h1 data-hero-intro>Play with<br /><em>intent.</em></h1>
          <p data-hero-intro className="hero-lede">Meno Arena is where organized competition meets the people who make it matter. Find your next bracket, build a real team, and leave a mark.</p>
          <div data-hero-intro className="hero-actions">
            <Button className="button-primary" asChild><a href="#tournaments">Explore tournaments <ArrowUpRight size={16} /></a></Button>
            <Button className="button-quiet" variant="ghost" asChild><a href="#how-it-works">How it works <ChevronRight size={16} /></a></Button>
          </div>
          <div data-hero-intro className="hero-proof"><div className="avatar-stack"><span>JF</span><span>RK</span><span>LM</span><span>+</span></div><span><strong>18,620</strong> competitors already in the arena</span></div>
        </div>
        <ParallaxHeroArt />
      </div>
      <div className="hero-foot page-shell"><span>SCROLL TO ENTER</span><span className="hero-foot__line" /><span>EST. 2024 · WORLDWIDE</span></div>
    </section>
  );
}

function LiveTicker() {
  const hub = trpc.community.hub.useQuery();
  const rows = hub.data?.streamSchedule?.length
    ? hub.data.streamSchedule.map(item => ({ id: item.matchId, a: item.homeTeam, b: item.awayTeam, game: item.game ?? "Arena", score: item.status === "live" ? "LIVE" : "VS" }))
    : fallbackLiveMatches;
  const tickers = [...rows, ...rows];
  return <div className="live-ticker"><div className="page-shell live-ticker__inner"><div className="live-ticker__label"><CircleDot size={13} /> Live now</div><div className="ticker-viewport"><div className="ticker-items">{tickers.map((match, index) => <Link href={match.id ? `/matches/${match.id}` : "/tournaments/live"} className="ticker-match" key={`${match.a}-${index}`}><span>{match.game}</span><strong>{match.a}</strong><b>{match.score}</b><strong>{match.b}</strong></Link>)}</div></div><Link href="/tournaments/live" className="ticker-link">View all <ArrowUpRight size={14} /></Link></div></div>;
}

function TournamentSection() {
  const featured = trpc.tournaments.featured.useQuery();
  const items = (featured.data ?? []).slice(0, 3);
  return (
    <section className="section-block" id="tournaments">
      <div className="page-shell">
        <div className="section-heading">
          <div><SectionLabel>01 / On the calendar</SectionLabel><h2>Find your next<br /><span>high-stakes room.</span></h2></div>
          <Link className="text-link" href="/tournaments/live">View all tournaments <ArrowUpRight size={15} /></Link>
        </div>
        <div className="tournament-grid">
          {items.map((tournament, index) => {
            const theme = CARD_ACCENTS[index % CARD_ACCENTS.length];
            const date = new Date(tournament.startsAt).toLocaleDateString([], { month: "short", day: "numeric" });
            return (
              <article className={`tournament-card tournament-card--${index === 0 ? "featured" : ""}`} key={tournament.id} style={{ "--card-accent": theme.accent } as React.CSSProperties}>
                <div className="tournament-card__art" style={{ background: theme.art }}>
                  <span className="card-index">0{index + 1}</span>
                  <span className="card-live-label">{TOURNAMENT_STATUS_LABELS[tournament.status]}</span>
                  <div className="card-art-mark">{index === 0 ? <Shield size={50} strokeWidth={1} /> : <Trophy size={42} strokeWidth={1} />}</div>
                </div>
                <div className="tournament-card__body">
                  <div className="card-meta"><span>{tournament.game}</span><span>{date}</span></div>
                  <h3><Link href={`/tournaments/${tournament.id}`}>{tournament.name}</Link></h3>
                  <p>{FORMAT_LABELS[tournament.format]}{tournament.clanEligible ? " · Clan eligible" : ""}</p>
                  <div className="tournament-card__footer">
                    <span><small>Prize pool</small><strong>{formatCents(tournament.prizePoolCents)}</strong></span>
                    <span><small>Capacity</small><strong>{tournament.registeredCount} / {tournament.maxTeams} teams</strong></span>
                    <Link className="circle-arrow" href={`/tournaments/${tournament.id}`} aria-label={`Open ${tournament.name}`}><ArrowUpRight size={16} /></Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function LiveMatches() {
  const hub = trpc.community.hub.useQuery();
  const matches = hub.data?.streamSchedule?.length
    ? hub.data.streamSchedule.slice(0, 3).map(item => ({
        id: item.matchId,
        a: item.homeTeam,
        b: item.awayTeam,
        game: item.game ?? "Arena",
        score: item.status === "live" ? "LIVE" : "UPCOMING",
        status: item.status === "live" ? "ON AIR" : "SCHEDULED",
        progress: item.status === "live" ? "72%" : "25%",
      }))
    : fallbackLiveMatches;
  return <section className="section-block section-block--tight" id="matches"><div className="page-shell"><div className="section-heading section-heading--row"><div><SectionLabel>02 / Watch the room</SectionLabel><h2>Live <span>matches.</span></h2></div><div className="live-status"><span className="pulse-dot" /> Scores update in real time</div></div><div className="match-list">{matches.map((match) => <article className="match-row" key={match.id ?? `${match.a}-${match.b}`}><div className="match-row__game"><span className="game-mini game-mini--lime">{match.game.slice(0, 2).toUpperCase()}</span><span>{match.game}</span></div><div className="match-row__teams"><strong>{match.a}</strong><b>{match.score}</b><strong>{match.b}</strong></div><div className="match-row__progress"><div><span style={{ width: match.progress }} /></div><small>{match.status}</small></div><Link href={match.id ? `/matches/${match.id}` : "/tournaments/live"} className="watch-button"><Play size={13} fill="currentColor" /> Watch</Link></article>)}</div></div></section>;
}

function GameSection() {
  const gamesQuery = trpc.games.list.useQuery();
  const catalog = gamesQuery.data?.length
    ? gamesQuery.data.map(game => ({
        slug: game.slug,
        name: game.name,
        meta: `${game.tournamentCount} ${game.tournamentCount === 1 ? "event" : "events"} · ${game.teamCount} ${game.teamCount === 1 ? "team" : "teams"}`,
        tone: GAME_TONES[game.slug]?.tone ?? "#d8ff62",
        glyph: GAME_TONES[game.slug]?.glyph ?? game.shortName.slice(0, 1),
      }))
    : GAMES.map(game => ({
        slug: game.slug,
        name: game.name,
        meta: game.tagline,
        tone: GAME_TONES[game.slug]?.tone ?? "#d8ff62",
        glyph: GAME_TONES[game.slug]?.glyph ?? game.shortName.slice(0, 1),
      }));
  return <section className="section-block section-block--dark" id="games"><div className="page-shell"><div className="section-heading"><div><SectionLabel>03 / Pick your arena</SectionLabel><h2>Every game has<br /><span>its own gravity.</span></h2></div><Link className="text-link" href="/games">Browse all games <ArrowUpRight size={15} /></Link></div><div className="game-grid">{catalog.map((game, index) => <ParallaxGameCard key={game.slug} name={game.name} meta={game.meta} tone={game.tone} index={index} glyph={game.glyph} href={`/games/${game.slug}`} />)}</div></div></section>;
}

function LeaderboardSection() {
  const leaderboard = trpc.clans.leaderboard.useQuery({ limit: 4 });
  const platform = trpc.analytics.platform.useQuery();
  const rows = (leaderboard.data ?? []).slice(0, 4);
  return (
    <section className="section-block" id="teams">
      <div className="page-shell leaderboard-layout">
        <div className="leaderboard-intro">
          <SectionLabel>04 / The standings</SectionLabel>
          <h2>Built by<br /><span>the best.</span></h2>
          <p>The teams at the top don’t get there by accident. Track the climb, find your rivals, and make the next move count.</p>
          <Link className="text-link" href="/clans">Open leaderboard <ArrowUpRight size={15} /></Link>
          <div className="stat-rule">
            <span><strong>{platform.data?.clans ?? rows.length}</strong><small>active clans</small></span>
            <span><strong>{platform.data?.players ?? 0}</strong><small>registered players</small></span>
          </div>
        </div>
        <div className="leaderboard-table">
          <div className="leaderboard-table__head"><span>Global ranking</span><span>Trophies / earnings</span></div>
          {rows.map((clan, index) => (
            <Link href={`/clans/${clan.id}`} className="leaderboard-line" key={clan.id}>
              <span className="leaderboard-rank">{String(clan.rank).padStart(2, "0")}</span>
              <span className="team-avatar" style={{ background: CLAN_COLORS[index % CLAN_COLORS.length] }}>{clan.tag.slice(0, 1)}</span>
              <span className="team-name"><strong>{clan.name}</strong><small>{clan.tag} · {clan.region ?? "Global"}</small></span>
              <span className="team-points"><strong>{clan.trophies} trophies</strong><small className="positive">{formatCents(clan.prizeEarningsCents)}</small></span>
              <ChevronRight size={16} className="leaderboard-chevron" />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function SponsorSection() {
  const landing = trpc.sponsors.featured.useQuery({ placement: "landing" });
  const partner = landing.data?.[0];
  return <section className="sponsor-strip"><div className="page-shell sponsor-strip__inner"><div><span className="sponsor-kicker">THE ARENA IS PRESENTED BY</span><strong>{partner?.name ?? "ARC / NINE"}</strong></div><ShimmerLine /><p>{partner?.body ?? "Partners who believe competitive gaming deserves a bigger stage."}</p><Link href="/sponsors" className="text-link">Partner with us <ArrowUpRight size={15} /></Link></div></section>;
}

export default function Home() {
  return <div className="app-shell"><SiteHeader /><main><Hero /><LiveTicker /><ScrollReveal><TournamentSection /></ScrollReveal><ScrollReveal delay={60}><LiveMatches /></ScrollReveal><ScrollReveal delay={90}><GameSection /></ScrollReveal><ScrollReveal delay={120}><LeaderboardSection /></ScrollReveal><ScrollReveal delay={150}><SponsorSection /></ScrollReveal><ScrollReveal delay={180}><section className="final-cta" id="how-it-works"><div className="page-shell final-cta__inner"><div><SectionLabel>05 / Your move</SectionLabel><h2>There’s a bracket<br /><span>with your name on it.</span></h2></div><Button className="button-primary" asChild><Link href="/profile">Create your profile <ArrowUpRight size={16} /></Link></Button></div></section></ScrollReveal></main><footer className="site-footer"><div className="page-shell site-footer__inner"><Logo /><span>Competition, organized.</span><div className="footer-links"><a href="#how-it-works">About</a><Link href="/tournaments/live">Rules</Link><Link href="/sponsors">Sponsors</Link><a href="mailto:hello@menoarena.gg">Contact</a></div><span className="footer-copy">© 2024 Meno Arena</span></div></footer></div>;
}
