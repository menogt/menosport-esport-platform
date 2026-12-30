import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { reducedMotion, whenSeen } from "./motion";

/**
 * Text cut along its middle: the two halves slide in from opposite sides and lock.
 * The second copy is decorative, so assistive tech reads the words once.
 */
export function SliceText({ children, delay = 0, className, whenVisible = false }: { children: ReactNode; delay?: number; className?: string; whenVisible?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [play, setPlay] = useState(() => !whenVisible || reducedMotion());
  useEffect(() => {
    if (play || !ref.current) return;
    return whenSeen(ref.current, () => setPlay(true));
  }, [play]);
  return (
    <span ref={ref} className={cn("slice", className)} data-play={play} style={{ "--slice-delay": `${delay}ms` } as CSSProperties}>
      <span className="slice__half slice__half--top">{children}</span>
      <span className="slice__half slice__half--bottom" aria-hidden="true">{children}</span>
    </span>
  );
}
