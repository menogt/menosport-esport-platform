import { useLayoutEffect, useRef, type ReactNode } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export type PathStep = { title: string; body: string; proof: ReactNode };

/** The steps of a tournament joined by one wire that scrolling draws, elbowing between them like a bracket. */
export function TournamentPath({ steps }: { steps: PathStep[] }) {
  const ref = useRef<HTMLOListElement>(null);

  useLayoutEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const context = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>(".path__wire").forEach(wire => {
        const [across, down] = Array.from(wire.querySelectorAll(".won"));
        gsap
          .timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: wire, start: "top 72%", end: "top 40%", scrub: 0.4 } })
          .fromTo(across, { scaleX: 0 }, { scaleX: 1, duration: 3 })
          .fromTo(down, { scaleY: 0 }, { scaleY: 1, duration: 1 });
      });
    }, ref);
    return () => context.revert();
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
