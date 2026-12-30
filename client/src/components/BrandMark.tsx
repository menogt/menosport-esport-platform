import { Link } from "wouter";
import { LogoMark, Wordmark } from "@/components/Logo";
import { cn } from "@/lib/utils";

/** Brand mark with the Meno Arena emblem. Links to the homepage. */
export function BrandMark({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <Link href="/" className={cn("brand-mark", className)} aria-label="Meno Arena home">
      <LogoMark className="brand-mark__logo" />
      {!compact && <Wordmark className="brand-mark__type" />}
    </Link>
  );
}
