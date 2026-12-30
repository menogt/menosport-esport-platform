import { useCallback, useEffect, useRef } from "react";
import { useBrowserLocation, useSearch, type BrowserLocationHook } from "wouter/use-browser-location";
import { LogoMark } from "@/components/Logo";
import { gameTheme } from "@/lib/gameTheme";
import { reducedMotion, setCover } from "./motion";

const CLOSE_MS = 230;
const OPEN_MS = 460;
/** How long the closed halves may wait for the next page's code before opening anyway. */
const MAX_WAIT_MS = 700;
let play: ((path: string, go: () => void) => void) | null = null;

const section = (path: string) => path.split(/[?#]/)[0]!;
/** Moves inside the dashboard and the sign-in steps are frequent, so they change at once. */
const instant = (from: string, to: string) => from === to || (from.startsWith("/dashboard") && to.startsWith("/dashboard")) || to.startsWith("/auth") || to.startsWith("/login") || to.startsWith("/register");

/** wouter's browser location, except that opening another page first closes the two halves over the screen. */
export const useWipeLocation: BrowserLocationHook = options => {
  const [location, navigate] = useBrowserLocation(options);
  const wrapped = useCallback<typeof navigate>((to, navigateOptions) => {
    const target = String(to);
    if (!play || reducedMotion() || instant(window.location.pathname, section(target))) return navigate(to, navigateOptions);
    play(target, () => navigate(to, navigateOptions));
  }, [navigate]);
  return [location, wrapped];
};
(useWipeLocation as { searchHook?: typeof useSearch }).searchHook = useSearch;

/** Home side and away side meet on a slanted seam, the page changes behind them, and they part again. */
export function PageWipe() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const [left, right, seam, core] = Array.from(root.children) as (HTMLElement | SVGElement)[];
    let busy = false;
    play = (path, go) => {
      if (busy) return go();
      busy = true;
      setCover("wipe", true);
      const slug = path.match(/^\/games\/([\w-]+)/)?.[1];
      root.style.setProperty("--wipe", slug ? gameTheme(slug).line : "var(--arena-accent)");
      root.dataset.on = "";
      const ease = "cubic-bezier(0.77, 0, 0.175, 1)";
      const out = "cubic-bezier(0.23, 1, 0.32, 1)";
      left!.animate([{ transform: "translateX(-101%)" }, { transform: "none" }], { duration: CLOSE_MS, easing: ease, fill: "forwards" });
      right!.animate([{ transform: "translateX(101%)" }, { transform: "none" }], { duration: CLOSE_MS, easing: ease, fill: "forwards" });
      // Timers rather than animation events: a hidden tab must still navigate.
      window.setTimeout(() => {
        go();
        // The emblem locks onto the seam and stays there for as long as the next page takes.
        core!.animate([{ opacity: 0, transform: "rotate(-90deg) scale(2.2)" }, { opacity: 1, transform: "rotate(0deg) scale(1)" }], { duration: 200, easing: out, fill: "forwards" });
        seam!.animate([{ transform: "scaleY(0)", opacity: 1 }, { transform: "scaleY(1)", opacity: 1 }], { duration: 160, easing: out, fill: "forwards" });
        const closedAt = performance.now();
        const open = () => {
          if (document.querySelector("[data-page-loading]") && performance.now() - closedAt < MAX_WAIT_MS) return void window.setTimeout(open, 60);
          setCover("wipe", false);
          core!.animate([{ opacity: 0, transform: "rotate(45deg) scale(1.8)" }], { duration: 240, easing: out, fill: "forwards" });
          seam!.animate([{ opacity: 0 }], { duration: 160, easing: out, fill: "forwards" });
          left!.animate([{ transform: "none" }, { transform: "translateX(-101%)" }], { duration: OPEN_MS, easing: ease, fill: "forwards" });
          right!.animate([{ transform: "none" }, { transform: "translateX(101%)" }], { duration: OPEN_MS, easing: ease, fill: "forwards" });
          window.setTimeout(() => { delete root.dataset.on; busy = false; }, OPEN_MS);
        };
        window.setTimeout(open, 120);
      }, CLOSE_MS);
    };
    return () => { play = null; };
  }, []);
  return <div ref={ref} className="wipe" aria-hidden="true"><i /><i /><i /><LogoMark /></div>;
}
