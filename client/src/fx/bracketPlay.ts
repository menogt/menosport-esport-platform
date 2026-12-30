import { FX_COLORS } from "./motion";
import { fx } from "./particles";

const OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const IN_OUT = "cubic-bezier(0.77, 0, 0.175, 1)";
const CORE_MS = 460;

/**
 * Opens a bracket from its core. The final ignites, wires shoot outwards round by
 * round and turn each match over as they arrive, then every winner's run travels
 * back in to the final. Reads the layout from data attributes set by BracketView.
 */
export function playBracket(root: HTMLElement, onDone: () => void) {
  const all = <T extends Element>(selector: string) => Array.from(root.querySelectorAll<T & HTMLElement>(selector));
  const depthOf = (element: Element) => Number(element.closest<HTMLElement>("[data-depth]")?.dataset.depth ?? 0);
  const deepest = Math.max(0, ...all("[data-depth]").map(element => Number(element.dataset.depth)));
  const step = deepest > 3 ? 250 : 330;
  const run = deepest > 3 ? 150 : 210;
  const animations: Animation[] = [];
  const timers: number[] = [];
  const play = (element: Element, frames: Keyframe[], options: KeyframeAnimationOptions) => animations.push(element.animate(frames, { fill: "backwards", ...options }));

  const core = root.querySelector<HTMLElement>(".bk-core");
  if (core) {
    play(core, [
      { opacity: 0, transform: "rotate(-180deg) scale(0.3)" },
      { opacity: 1, transform: "rotate(0deg) scale(1.15)", offset: 0.55 },
      { opacity: 1, transform: "rotate(0deg) scale(0.9)", offset: 0.75 },
      { opacity: 0, transform: "rotate(45deg) scale(3)" },
    ], { duration: CORE_MS + 220, easing: "linear" });
    timers.push(window.setTimeout(() => {
      const box = core.getBoundingClientRect();
      if (box.top > 0 && box.bottom < window.innerHeight) fx.burst(box.left + box.width / 2, box.top + box.height / 2, { colors: [FX_COLORS.apricot, FX_COLORS.text], power: 0.8, branches: 8, shards: 16 });
    }, CORE_MS));
  }

  const wireAt = (depth: number) => CORE_MS + 130 + (depth - 1) * step;
  all("[data-match]").forEach(card => {
    const depth = depthOf(card);
    const side = card.closest<HTMLElement>("[data-side]")?.dataset.side;
    if (!depth) return play(card, [{ opacity: 0, clipPath: "inset(48% 48%)" }, { opacity: 1, clipPath: "inset(48% -4%)", offset: 0.4 }, { opacity: 1, clipPath: "inset(-12% -4%)" }], { delay: CORE_MS - 60, duration: 460, easing: IN_OUT });
    const index = Array.from(card.closest("[data-depth]")!.querySelectorAll("[data-match]")).indexOf(card);
    const origin = side === "right" ? "0% 50%" : "100% 50%";
    play(card, [
      { opacity: 0, transform: `perspective(800px) rotateY(${side === "right" ? -96 : 96}deg)`, transformOrigin: origin },
      { opacity: 1, offset: 0.2 },
      { opacity: 1, transform: "none", transformOrigin: origin },
    ], { delay: wireAt(depth) + step * 0.7 + index * 34, duration: 460, easing: OUT });
  });
  all(".bk-label").forEach(label => play(label, [{ opacity: 0 }, { opacity: 1 }], { delay: depthOf(label) ? wireAt(depthOf(label)) + step : CORE_MS, duration: 200 }));

  // Wires are drawn from a match to the next one, so growing outwards means revealing them from their end.
  all<SVGPathElement>(".bk-wire").forEach(path => play(path, [{ strokeDasharray: "1 1", strokeDashoffset: "-1" }, { strokeDasharray: "1 1", strokeDashoffset: "0" }], { delay: wireAt(depthOf(path)), duration: step + 140, easing: IN_OUT }));
  all<SVGPathElement>(".bk-comet").forEach(path => play(path, [{ opacity: 1, strokeDasharray: "0.14 3", strokeDashoffset: "-1" }, { opacity: 1, strokeDasharray: "0.14 3", strokeDashoffset: "0.14" }], { delay: wireAt(depthOf(path)), duration: step + 140, easing: IN_OUT, fill: "none" }));

  const home = wireAt(deepest) + step * 0.7 + 430;
  const won = all<SVGPathElement>(".bk-won");
  won.forEach(path => play(path, [{ strokeDasharray: "1 1", strokeDashoffset: "1" }, { strokeDasharray: "1 1", strokeDashoffset: "0" }], { delay: home + (deepest - depthOf(path)) * run, duration: run + 90, easing: "linear" }));
  all("[data-winner-score]").forEach(score => play(score, [{ backgroundColor: "transparent", color: "inherit", transform: "scale(1)" }, { transform: "scale(1.5)", offset: 0.4 }, { transform: "scale(1)" }], { delay: home + (deepest - depthOf(score)) * run - 60, duration: 320, easing: OUT }));

  const champion = root.querySelector<HTMLElement>(".bk-champion");
  const end = home + (won.length ? deepest * run + 90 : 0);
  if (champion) {
    play(champion, [{ opacity: 0, transform: "scale(2.2)" }, { opacity: 1, transform: "scale(0.94)", offset: 0.7 }, { opacity: 1, transform: "scale(1)" }], { delay: end, duration: 340, easing: "cubic-bezier(0.77, 0, 0.175, 1)" });
    timers.push(window.setTimeout(() => fx.from(champion, { colors: [FX_COLORS.apricot, FX_COLORS.text, FX_COLORS.mint], power: 1.15, branches: 12, shards: 32 }), end + 230));
  }
  timers.push(window.setTimeout(onDone, end + 420));

  return () => { timers.forEach(window.clearTimeout); animations.forEach(animation => animation.cancel()); };
}
