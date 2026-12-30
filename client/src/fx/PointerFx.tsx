import { useEffect } from "react";
import { FX_COLORS, clamp, finePointer, reducedMotion } from "./motion";
import { fx } from "./particles";

const TILT = 7;

/**
 * Two page-wide pointer effects, each from a single listener:
 * a hit marker where a control was clicked, and a 3D lean for anything marked `data-tilt`.
 */
export function PointerFx() {
  useEffect(() => {
    if (!finePointer() || reducedMotion()) return;
    let tilted: HTMLElement | null = null;
    let frame = 0;
    const release = () => { tilted?.style.removeProperty("transform"); tilted?.style.removeProperty("--glare"); tilted?.removeAttribute("data-tilting"); tilted = null; };

    const onDown = (event: PointerEvent) => {
      if (event.button !== 0 || !(event.target as Element | null)?.closest?.("a, button, [role=tab], label:has(input)")) return;
      fx.hit(event.clientX, event.clientY, (event.target as Element).closest(".btn--main, [data-slot=button]") ? FX_COLORS.apricot : FX_COLORS.text);
    };
    const onMove = (event: PointerEvent) => {
      const card = (event.target as Element | null)?.closest?.<HTMLElement>("[data-tilt]") ?? null;
      if (card !== tilted) { release(); tilted = card; card?.setAttribute("data-tilting", ""); }
      if (!card || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!tilted) return;
        const box = tilted.getBoundingClientRect();
        const x = clamp((event.clientX - box.left) / box.width) - 0.5;
        const y = clamp((event.clientY - box.top) / box.height) - 0.5;
        const strength = Number(tilted.dataset.tilt) || TILT;
        tilted.style.transform = `perspective(900px) rotateX(${(-y * strength).toFixed(2)}deg) rotateY(${(x * strength).toFixed(2)}deg)`;
        tilted.style.setProperty("--glare", `${((x + 0.5) * 100).toFixed(1)}% ${((y + 0.5) * 100).toFixed(1)}%`);
      });
    };
    document.addEventListener("pointerdown", onDown, { passive: true });
    document.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", release);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", release);
      cancelAnimationFrame(frame);
      release();
    };
  }, []);
  return null;
}
