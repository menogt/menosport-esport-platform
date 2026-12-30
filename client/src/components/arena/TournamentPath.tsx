import { useLayoutEffect, useRef, type ReactNode } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export type PathStep = { title: string; body: string; proof: ReactNode };

/** The steps of a tournament joined by one wire that scrolling draws. Each step lights up when the wire reaches it. */
export function TournamentPath({ steps }: { steps: PathStep[] }) {
  const ref = useRef<HTMLOListElement>(null);

  useLayoutEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const context = gsap.context(() => {
      const cards = gsap.utils.toArray<HTMLElement>(".path__card");
      cards.forEach((card, index) => {
        card.dataset.lit = "false";
        const light = () => { card.dataset.lit = "true"; };
        ScrollTrigger.create({ trigger: card, start: index ? "top 46%" : "top 74%", onEnter: light });
      });
      gsap.utils.toArray<HTMLElement>(".path__wire").forEach((wire, index) => {
        const [across, down] = Array.from(wire.querySelectorAll(".won"));
        const next = cards[index + 1];
        gsap
          .timeline({ defaults: { ease: "none" }, onComplete: () => { if (next) next.dataset.lit = "true"; }, scrollTrigger: { trigger: wire, start: "top 72%", end: "top 40%", scrub: 0.4 } })
          .fromTo(across, { scaleX: 0 }, { scaleX: 1, duration: 3 })
          .fromTo(down, { scaleY: 0 }, { scaleY: 1, duration: 1 });
      });
    }, ref);
    return () => {
      context.revert();
      ref.current?.querySelectorAll<HTMLElement>(".path__card").forEach(card => delete card.dataset.lit);
    };
  }, [steps.length]);

  return (
    <ol className="path" ref={ref}>
      {steps.map((step, index) => (
        <li className="path__step" key={step.title}>
          <div className="path__card">
            <div><h3>{step.title}</h3><p>{step.body}</p></div>
            <div className="proof">{step.proof}</div>
          </div>
          {index < steps.length - 1 && (
            <div className="path__wire" aria-hidden="true"><i /><i /><i className="won" /><i className="won" /></div>
          )}
        </li>
      ))}
    </ol>
  );
}
