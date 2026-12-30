import { useEffect, type PropsWithChildren } from "react";
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

let active: Lenis | null = null;

/** Jumps to the top and cancels any wheel momentum, which would otherwise carry on into the next page. */
export function resetScroll() {
  if (active) active.scrollTo(0, { immediate: true, force: true });
  else window.scrollTo(0, 0);
}

/** Glides until the element sits in the middle of the screen. */
export function scrollToMiddle(element: HTMLElement) {
  if (active) active.scrollTo(element, { offset: (element.offsetHeight - window.innerHeight) / 2, duration: 0.5 });
  else element.scrollIntoView({ block: "center" });
}

/** Eased wheel scrolling, kept in step with GSAP ScrollTrigger. Off when the visitor prefers reduced motion. */
export default function SmoothScrollProvider({ children }: PropsWithChildren) {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const lenis = new Lenis({ autoRaf: false, smoothWheel: true, syncTouch: false, lerp: 0.12 });
    active = lenis;
    const handleScroll = () => ScrollTrigger.update();
    lenis.on("scroll", handleScroll);

    let frameId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      frameId = window.requestAnimationFrame(raf);
    };
    frameId = window.requestAnimationFrame(raf);

    // Data arriving after first paint changes the page height, so trigger positions are re-measured.
    let pending = 0;
    const observer = new ResizeObserver(() => {
      window.clearTimeout(pending);
      pending = window.setTimeout(() => ScrollTrigger.refresh(), 150);
    });
    observer.observe(document.body);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(pending);
      observer.disconnect();
      lenis.off("scroll", handleScroll);
      lenis.destroy();
      active = null;
    };
  }, []);

  return <>{children}</>;
}
