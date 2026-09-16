import { Link } from "wouter";
import { cn } from "@/lib/utils";

const markUrl = "/logo.svg";

/** Brand mark with the Meno Arena emblem. Links to the homepage. */
export function BrandMark({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <Link href="/" className={cn("inline-flex items-center gap-2.5", className)} aria-label="Meno Arena home">
      <span className="grid h-8 w-8 place-items-center overflow-hidden rounded-lg border border-lime-300/60 bg-lime-300/5 shadow-[0_0_18px_rgba(190,242,100,0.14)]">
        <img src={markUrl} alt="" className="h-full w-full object-contain" />
      </span>
      {!compact && <span className="font-display text-sm font-semibold tracking-[0.16em] text-white">MENO<span className="text-lime-300">ARENA</span></span>}
    </Link>
  );
}
