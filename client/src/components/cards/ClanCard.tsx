import { Link } from "wouter";
import { BadgeCheck, Heart, Trophy } from "lucide-react";
import { formatCents } from "@shared/arena";
import { GameThumb } from "@/components/GameThumb";
import { ACCENTS } from "@/lib/gameTheme";
import { cn } from "@/lib/utils";

export type ClanCardView = {
  id: number;
  name: string;
  tag: string;
  region?: string | null;
  logoUrl?: string | null;
  bannerUrl?: string | null;
  verified?: boolean;
  followerCount?: number;
  trophies?: number;
  prizeEarningsCents?: number;
  teamCount?: number;
  games?: string[];
  foundedYear?: number | null;
};

/** Shield-style placeholder emblem so no trademarked org logos are needed. */
export function ClanEmblem({ clan, size = "md", index = 0, className }: { clan: { name: string; tag: string; logoUrl?: string | null }; size?: "sm" | "md" | "lg" | "xl"; index?: number; className?: string }) {
  const tone = ACCENTS[index % ACCENTS.length];
  const sizes = { sm: "h-9 w-9 text-sm", md: "h-14 w-14 text-lg", lg: "h-20 w-20 text-2xl", xl: "h-28 w-28 text-4xl" };
  return (
    <span className={cn("relative grid shrink-0 place-items-center overflow-hidden font-display font-extrabold leading-none text-white before:absolute before:inset-[3px] before:-z-10 before:bg-arena-panel before:[clip-path:inherit] isolate", sizes[size], className)} style={{ clipPath: "polygon(50% 0%, 100% 18%, 100% 62%, 50% 100%, 0% 62%, 0% 18%)", background: clan.logoUrl ? "var(--arena-bg)" : `linear-gradient(160deg, ${tone}, color-mix(in srgb, ${tone} 30%, #0a0d0c))` }}>
      {clan.logoUrl ? <img src={clan.logoUrl} alt={clan.name} className="h-full w-full object-cover" loading="lazy" /> : clan.tag.slice(0, 3)}
    </span>
  );
}

export function ClanCard({ clan, rank, index = 0, className }: { clan: ClanCardView; rank?: number; index?: number; className?: string }) {
  return (
    <Link href={`/clans/${clan.id}`} data-tilt="" className={cn("group relative flex flex-col overflow-hidden rounded-3xl bg-arena-panel transition-colors hover:bg-arena-lift", className)}>
      {clan.bannerUrl && <img src={clan.bannerUrl} alt="" className="h-24 w-full object-cover" loading="lazy" />}
      <div className="flex items-center gap-4 px-5 pt-5">
        <ClanEmblem clan={clan} size="lg" index={index} />
        <div className="min-w-0 flex-1 pb-1">
          <div className="flex items-center gap-1.5">
            <h3 className="truncate text-2xl font-bold text-white">{clan.name}</h3>
            {clan.verified && <BadgeCheck className="h-4 w-4 shrink-0 text-brand-300" aria-label="Verified" />}
          </div>
          <p className="mt-1 text-sm text-white/70">{rank != null && `Rank ${rank}, `}{clan.tag}, {clan.region ?? "Global"}{clan.foundedYear ? `, since ${clan.foundedYear}` : ""}</p>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/10 px-5 py-4 text-center">
        <div><p className="inline-flex items-center gap-1 font-display text-lg text-white"><Trophy className="h-3.5 w-3.5 text-brand-300" />{clan.trophies ?? 0}</p><p className="text-xs text-white/65">Trophies</p></div>
        <div><p className="font-display text-lg text-white">{formatCents(clan.prizeEarningsCents ?? 0)}</p><p className="text-xs text-white/65">Earnings</p></div>
        <div><p className="inline-flex items-center gap-1 font-display text-lg text-white"><Heart className="h-3.5 w-3.5 text-white/70" />{Intl.NumberFormat("en", { notation: "compact" }).format(clan.followerCount ?? 0)}</p><p className="text-xs text-white/65">Followers</p></div>
      </div>
      {clan.games?.length ? (
        <div className="flex flex-wrap items-center gap-1.5 px-5 pb-5">
          {(() => { const rosterCount = clan.teamCount ?? clan.games.length; return <span className="mr-1 text-xs text-white/65">{rosterCount} {rosterCount === 1 ? "roster" : "rosters"}</span>; })()}
          {clan.games.map(game => <GameThumb key={game} game={game} />)}
        </div>
      ) : null}
    </Link>
  );
}
