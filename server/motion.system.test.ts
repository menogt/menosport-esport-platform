import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(path, "utf8");

describe("motion system", () => {
  it("synchronises Lenis scroll updates with GSAP ScrollTrigger", () => {
    const provider = read("client/src/components/SmoothScrollProvider.tsx");
    expect(provider).toContain('import { ScrollTrigger } from "gsap/ScrollTrigger"');
    expect(provider).toContain("ScrollTrigger.update()");
    expect(provider).toContain("ScrollTrigger.refresh()");
  });

  it("plays the hero bracket with cheap properties and stops the live pulse for reduced motion", () => {
    const styles = read("client/src/index.css");
    const intro = styles.match(/@keyframes wire-in \{.*\}/)?.[0] ?? "";
    expect(intro).toContain("clip-path");
    expect(intro).not.toMatch(/\b(width|height|top|left|margin)\s*:/);

    const reduced = styles.slice(styles.lastIndexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reduced).toContain("animation-iteration-count: 1 !important");
    expect(reduced).toContain(".hb-wire .pulse { display: none; }");
  });

  it("leaves scroll-drawn steps finished when motion is reduced", () => {
    const steps = read("client/src/components/arena/TournamentPath.tsx");
    const guard = steps.indexOf('matchMedia("(prefers-reduced-motion: reduce)")');
    expect(guard).toBeGreaterThan(-1);
    expect(guard).toBeLessThan(steps.indexOf("gsap.context("));
  });

  it("rolls a changed score with transforms and leaves the old number out of view", () => {
    const styles = read("client/src/index.css");
    expect(styles).toMatch(/\.score__out \{ animation: score-out [^}]*forwards; \}/);
    expect(styles).toMatch(/@keyframes score-out \{ to \{ transform: translateY\(-1\d\d%\); \} \}/);
    expect(read("client/src/components/arena/Score.tsx")).toContain('aria-hidden="true"');
  });

  it("starts every new page at the top without leftover wheel momentum", () => {
    expect(read("client/src/components/ScrollToTop.tsx")).toContain("resetScroll()");
    expect(read("client/src/components/SmoothScrollProvider.tsx")).toContain("immediate: true");
  });
});
