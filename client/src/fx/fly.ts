import { clamp, FX_COLORS, reducedMotion } from "./motion";
import { fx } from "./particles";

/** Throws a copy of an element across the page into another one, for example a product into the cart. */
export function flyInto(source: Element | null | undefined, target: Element | null | undefined) {
  if (!source || !target || reducedMotion()) return;
  const from = source.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  // A target that is scrolled away still pulls the copy towards its edge of the screen.
  const tx = clamp(to.left + to.width / 2, 24, window.innerWidth - 24);
  const ty = clamp(to.top + to.height / 2, 24, window.innerHeight - 24);
  const copy = source.cloneNode(true) as HTMLElement;
  copy.setAttribute("aria-hidden", "true");
  copy.style.cssText = `position:fixed;left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px;margin:0;z-index:94;pointer-events:none;border-radius:10px;overflow:hidden`;
  document.body.appendChild(copy);
  const dx = tx - (from.left + from.width / 2);
  const dy = ty - (from.top + from.height / 2);
  const lift = Math.min(-90, -Math.abs(dx) * 0.18);
  const small = 34 / from.width;
  copy.animate(
    [
      { transform: "none", easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
      { transform: `translate(${dx * 0.28}px, ${dy * 0.2 + lift}px) rotate(-14deg) scale(0.62)`, offset: 0.42, easing: "cubic-bezier(0.77, 0, 0.175, 1)" },
      { transform: `translate(${dx}px, ${dy}px) rotate(24deg) scale(${small})` },
    ],
    { duration: 620, fill: "forwards" },
  );
  window.setTimeout(() => { copy.remove(); fx.burst(tx, ty, { colors: [FX_COLORS.apricot, FX_COLORS.text], power: 0.45, branches: 6, shards: 12 }); }, 600);
}
