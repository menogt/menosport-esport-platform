import { useEffect, useRef, useState, type CSSProperties } from "react";
import { reducedMotion, whenSeen } from "@/fx/motion";
import { cn } from "@/lib/utils";

const MAX_PIPS = 16;

/** Team slots taken in a tournament: one pip per slot, or a bar for big fields. */
export function SlotMeter({ taken, total, className }: { taken: number; total: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(reducedMotion);
  useEffect(() => (inView || !ref.current ? undefined : whenSeen(ref.current, () => setInView(true), "0px 0px -10% 0px")), [inView]);
  const filled = Math.min(Math.max(taken, 0), total);
  return (
    <div ref={ref} className={cn("slots", className)} data-in={inView}>
      {total <= MAX_PIPS ? (
        <div className="slots__pips" aria-hidden="true">
          {Array.from({ length: total }, (_, index) => <i key={index} data-on={index < filled} style={{ "--i": index } as CSSProperties} />)}
        </div>
      ) : (
        <div className="slots__bar" aria-hidden="true"><i style={{ width: `${(filled / total) * 100}%` }} /></div>
      )}
      <span>{taken} of {total} teams in</span>
    </div>
  );
}
