import { Button } from "@/components/ui/button";
import { toast } from "sonner";

/**
 * Minimal campaign shape the banner needs. Structurally compatible with both
 * `sponsors.featured()` rows (real API: `ctaLabel` + `ctaUrl`) and the legacy
 * `@shared/phase4` `SponsorCampaign` (`cta` only).
 */
export type SponsorBannerCampaign = {
  id: string | number;
  name: string;
  mark: string;
  headline: string;
  body?: string | null;
  tone: "lime" | "amber" | "steel" | string;
  tier?: string | null;
  logoUrl?: string | null;
  cta?: string | null;
  ctaLabel?: string | null;
  ctaUrl?: string | null;
};

export function SponsorBanner({ campaign, compact = false }: { campaign: SponsorBannerCampaign; compact?: boolean }) {
  const label = campaign.ctaLabel ?? campaign.cta ?? "Learn more";
  const buttonClass = "w-fit border-white/15 bg-white/[0.03] text-white hover:bg-white/10";
  return (
    <section className={`relative overflow-hidden rounded-3xl bg-arena-panel ${compact ? "p-5" : "p-6 md:p-8"}`}>
      <div className="relative grid gap-6 md:grid-cols-[auto_1fr_auto] md:items-center">
        <div className="grid h-14 w-14 place-items-center overflow-hidden rounded-full border border-white/15 bg-arena-panel text-sm font-bold text-white">
          {campaign.logoUrl ? <img src={campaign.logoUrl} alt={campaign.name} className="h-full w-full object-cover" loading="lazy" /> : campaign.mark}
        </div>
        <div>
          <p className="text-sm text-white/70">Presented with {campaign.name}{campaign.tier ? (campaign.tier === "partner" ? ", partner" : `, ${campaign.tier} partner`) : ""}</p>
          <h2 className="mt-1 text-2xl font-bold leading-tight text-white md:text-3xl">{campaign.headline}</h2>
          {!compact && campaign.body && <p className="mt-2 max-w-2xl text-sm leading-6 text-white/65">{campaign.body}</p>}
        </div>
        {campaign.ctaUrl ? (
          <Button asChild variant="outline" className={buttonClass}>
            <a href={campaign.ctaUrl} target="_blank" rel="noopener noreferrer sponsored">{label}</a>
          </Button>
        ) : (
          <Button onClick={() => toast.message(`${campaign.name} has not published a campaign link yet.`)} variant="outline" className={buttonClass}>{label}</Button>
        )}
      </div>
    </section>
  );
}
