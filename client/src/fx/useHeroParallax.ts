import { useLayoutEffect, type RefObject } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { finePointer, reducedMotion } from "./motion";

gsap.registerPlugin(ScrollTrigger);

/** Scrolling splits the headline and lets the scene behind it fall back; the pointer shifts the same layers a little. */
export function useHeroParallax(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const hero = ref.current;
    if (!hero || reducedMotion()) return;
    const context = gsap.context(() => {
      gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true } })
        .to(".hero__scene", { yPercent: 24, scale: 1.14, duration: 1 }, 0)
        .to(".hero__line--home", { xPercent: -46, duration: 0.55 }, 0)
        .to(".hero__line--away", { xPercent: 40, duration: 0.55 }, 0)
        .to(".hero__side", { y: -70, duration: 0.55 }, 0);
    }, hero);

    let stop = () => undefined as void;
    if (finePointer()) {
      const video = hero.querySelector(".hero__scene video");
      const words = hero.querySelector("h1");
      const to = (target: Element | null, property: string) => (target ? gsap.quickTo(target, property, { duration: 0.7, ease: "power3" }) : () => undefined);
      const [sceneX, sceneY, wordsX, wordsY] = [to(video, "x"), to(video, "y"), to(words, "x"), to(words, "y")];
      const onMove = (event: PointerEvent) => {
        const x = event.clientX / window.innerWidth - 0.5;
        const y = event.clientY / window.innerHeight - 0.5;
        sceneX(-x * 34); sceneY(-y * 22); wordsX(x * 12); wordsY(y * 8);
      };
      hero.addEventListener("pointermove", onMove, { passive: true });
      stop = () => { hero.removeEventListener("pointermove", onMove); gsap.set([video, words].filter(Boolean), { clearProps: "transform" }); };
    }
    return () => { stop(); context.revert(); };
  }, [ref]);
}
