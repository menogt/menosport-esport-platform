import type { ReactNode } from "react";
import { useDeal } from "./deal";

/** A grid whose cards are dealt out from its core when it is first seen, and again when `deal` changes (a new filter). */
export function DealGrid({ className, deal, children }: { className?: string; deal?: string | number | null; children: ReactNode }) {
  const ref = useDeal<HTMLDivElement>([deal]);
  return <div ref={ref} className={className}>{children}</div>;
}
