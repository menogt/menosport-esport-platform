import { useEffect, useRef, type ReactNode } from "react";
import { reducedMotion, whenSeen } from "./motion";

const NUMBER = /\d[\d,]*(?:\.\d+)?/;

/** Counts the first number inside a value ("$4,000", "12 / 16", "62%") up from zero the first time it is seen. */
export function CountUp({ value }: { value: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useRef(false);
  const text = typeof value === "number" ? String(value) : typeof value === "string" ? value : null;

  useEffect(() => {
    const element = ref.current;
    const found = text?.match(NUMBER);
    if (!element || !text || !found || seen.current || reducedMotion()) return;
    const target = Number(found[0].replace(/,/g, ""));
    if (!target) return;
    const decimals = found[0].split(".")[1]?.length ?? 0;
    let frame = 0;
    const cancel = whenSeen(element, () => {
      seen.current = true;
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / 900);
        const shown = target * (1 - Math.pow(1 - t, 4));
        element.textContent = t < 1 ? text.replace(NUMBER, shown.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: found[0].includes(",") })) : text;
        if (t < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }, "0px");
    return () => { cancel(); cancelAnimationFrame(frame); element.textContent = text; };
  }, [text]);

  return text === null ? <>{value}</> : <span ref={ref}>{text}</span>;
}
