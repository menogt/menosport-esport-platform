import { useLayoutEffect, useRef, type FocusEvent } from "react";
import { Link } from "wouter";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { GAMES } from "@shared/games";
import { Clip } from "@/components/arena/Clip";
import { GameField } from "@/components/arena/GameField";
import { SliceText } from "@/fx/SliceText";
import { clipForGame } from "@/lib/clips";
import { gameStyle } from "@/lib/gameTheme";

gsap.registerPlugin(ScrollTrigger);

const count = (value: number, one: string) => `${value} ${value === 1 ? one : `${one}s`}`;

/**
 * The games as places you travel through. On a wide screen the page holds still and
 * scrolling moves sideways from one game to the next, with the footage, the map and the
 * name each travelling at their own speed. On a phone the games stack over each other.
 * With reduced motion it is a plain grid.
 */
export function GameWorlds({ games }: { games: Map<string, { tournamentCount: number; teamCount: number }> }) {
  const ref = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const section = ref.current;
    const track = section?.querySelector<HTMLElement>(".worlds__track");
    if (!section || !track) return;
    const media = gsap.matchMedia(section);
    media.add("(min-width: 821px) and (prefers-reduced-motion: no-preference)", () => {
      section.dataset.travel = "";
      const distance = () => track.scrollWidth - section.clientWidth;
      const setHeight = () => { section.style.height = `${window.innerHeight + distance()}px`; };
      setHeight();
      ScrollTrigger.addEventListener("refreshInit", setHeight);
      const slide = gsap.to(track, { x: () => -distance(), ease: "none", scrollTrigger: { trigger: section, start: "top top", end: "bottom bottom", scrub: true, invalidateOnRefresh: true } });
      track.querySelectorAll<HTMLElement>(".world").forEach(world => {
        const pass = { trigger: world, containerAnimation: slide, start: "left right", end: "right left", scrub: true };
        gsap.fromTo(world.querySelector(".world__scene video"), { xPercent: -9 }, { xPercent: 9, ease: "none", scrollTrigger: pass });
        gsap.fromTo(world.querySelector(".world__name"), { x: 210 }, { x: -150, ease: "none", scrollTrigger: pass });
        gsap.fromTo(world.querySelector(".gf"), { xPercent: -16 }, { xPercent: 16, ease: "none", scrollTrigger: pass });
      });
      return () => { ScrollTrigger.removeEventListener("refreshInit", setHeight); section.style.height = ""; delete section.dataset.travel; };
    });
    return () => media.revert();
  }, []);

  // Tabbing to a game that is still off to the side travels to it.
  const onFocus = (event: FocusEvent<HTMLElement>) => {
    const section = ref.current;
    const world = (event.target as Element).closest<HTMLElement>(".world");
    if (!section || !world || section.dataset.travel === undefined || !world.matches(":focus-visible")) return;
    section.querySelector(".worlds__pin")!.scrollLeft = 0;
    window.scrollTo(0, section.offsetTop + Math.max(0, world.offsetLeft - (section.clientWidth - world.offsetWidth) / 2));
  };

  return (
    <section className="worlds" id="games" ref={ref} onFocus={onFocus}>
      <div className="worlds__pin">
        <div className="page-shell band__head"><h2><SliceText whenVisible>Pick your game</SliceText></h2><Link className="text-link" href="/games">All game hubs</Link></div>
        <div className="worlds__track">
          {GAMES.map(game => {
            const clip = clipForGame(game.slug);
            const live = games.get(game.slug);
            return (
              <Link key={game.slug} href={`/games/${game.slug}`} className="world field-host" style={gameStyle(game.slug)}>
                <GameField game={game.slug} />
                {clip && <span className="world__scene"><Clip name={clip} small={window.innerWidth < 700} /></span>}
                <h3 className="world__name">{game.name}</h3>
                <p>{live ? `${count(live.tournamentCount, "tournament")}, ${count(live.teamCount, "team")}` : game.tagline}</p>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
