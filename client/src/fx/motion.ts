const REDUCED = "(prefers-reduced-motion: reduce)";

/** Every effect in this folder checks this first, so "reduce motion" visitors get end states only. */
export const reducedMotion = () => typeof window === "undefined" || window.matchMedia(REDUCED).matches;
export const finePointer = () => typeof window !== "undefined" && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
export const onReducedMotionChange = (listener: () => void) => {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
};

export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

export const FX_COLORS = {
  apricot: "#fdb85b",
  ice: "#8adcf1",
  coral: "#fc7e76",
  mint: "#92e2b7",
  text: "#f2f9f0",
} as const;

const covers = new Set<string>();
const waiting = new Set<() => void>();
const covered = () => covers.size > 0 || (window as Window & { __introDone?: boolean }).__introDone === undefined;
const release = () => { if (!covered()) { const runs = Array.from(waiting); waiting.clear(); runs.forEach(run => run()); } };
if (typeof window !== "undefined") window.addEventListener("arena:intro-done", release);

/** The page wipe and full-screen moments report here while they hide the page. */
export const setCover = (name: string, covering: boolean) => { if (covering) covers.add(name); else covers.delete(name); release(); };

/** Runs now, or as soon as the intro, the page wipe or a moment starts to clear, so no opening plays unseen. Returns a cancel. */
export function whenUncovered(run: () => void) {
  if (!covered()) { run(); return () => undefined; }
  waiting.add(run);
  return () => { waiting.delete(run); };
}

/** Calls `run` once, when the element is on screen and nothing covers it. */
export function whenSeen(element: Element, run: () => void, rootMargin = "0px 0px -12% 0px") {
  let cancel = () => undefined as void;
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    cancel = whenUncovered(run);
  }, { rootMargin });
  observer.observe(element);
  return () => { observer.disconnect(); cancel(); };
}
