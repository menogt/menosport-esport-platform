import { useLayoutEffect, useRef, type DependencyList, type RefObject } from "react";
import { reducedMotion, whenSeen } from "./motion";

const OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const MAX_DEALT = 18;

/** Throws cards out from a core point to their places, the way a draw is dealt. */
export function dealFromCore(container: HTMLElement, cards: HTMLElement[], origin: "center" | "bottom" = "center") {
  if (reducedMotion() || !cards.length) return;
  const box = container.getBoundingClientRect();
  const visible = { top: Math.max(box.top, 0), bottom: Math.min(box.bottom, window.innerHeight) };
  const cx = box.left + box.width / 2;
  const cy = origin === "center" ? (visible.top + visible.bottom) / 2 : visible.bottom;
  cards.slice(0, MAX_DEALT).forEach((card, index) => {
    const rect = card.getBoundingClientRect();
    const dx = cx - (rect.left + rect.width / 2);
    const dy = cy - (rect.top + rect.height / 2);
    const tilt = Math.max(-16, Math.min(16, dx / 28)) + (index % 2 ? 4 : -4);
    card.animate(
      [
        { opacity: 0, transform: `translate(${dx * 0.7}px, ${dy * 0.7}px) rotate(${tilt}deg) scale(0.5)` },
        { opacity: 1, offset: 0.35 },
        { opacity: 1, transform: "none" },
      ],
      { duration: 620, delay: Math.min(index * 42, 460), easing: OUT, fill: "backwards" },
    );
  });
}

/** Deals a grid's children when it first scrolls into view, and again when `deps` change (a new filter, a new tab). */
export function useDeal<T extends HTMLElement>(deps: DependencyList): RefObject<T | null> {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const container = ref.current;
    if (!container || reducedMotion()) return;
    return whenSeen(container, () => dealFromCore(container, Array.from(container.children) as HTMLElement[], "bottom"), "0px");
  }, deps);
  return ref;
}

/** Turns rows over one after another, like the boards that announce a schedule. */
export function useFlap<T extends HTMLElement>(deps: DependencyList): RefObject<T | null> {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const container = ref.current;
    if (!container || reducedMotion()) return;
    return whenSeen(container, () => {
      (Array.from(container.children) as HTMLElement[]).slice(0, MAX_DEALT).forEach((row, index) => {
        row.animate(
          [
            { opacity: 0, transform: "perspective(900px) rotateX(-88deg)", transformOrigin: "50% 0" },
            { opacity: 1, transform: "perspective(900px) rotateX(14deg)", transformOrigin: "50% 0", offset: 0.62 },
            { opacity: 1, transform: "none", transformOrigin: "50% 0" },
          ],
          { duration: 520, delay: index * 80, easing: OUT, fill: "backwards" },
        );
      });
    }, "0px 0px -8% 0px");
  }, deps);
  return ref;
}
