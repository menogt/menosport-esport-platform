import { Link } from "wouter";
import { cn } from "@/lib/utils";

/** Brand mark with the Meno Arena emblem. Links to the homepage. */
export function BrandMark({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <Link href="/" className={cn("brand-mark", className)} aria-label="Meno Arena home">
      <img src="/logo.svg" alt="" width={34} height={34} />
      {!compact && <span className="brand-mark__type">Meno Arena</span>}
    </Link>
  );
}
