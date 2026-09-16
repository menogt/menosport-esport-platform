import { Link } from "wouter";
import { ArrowUpRight, BadgeCheck, ExternalLink, Handshake, Layers, Mail, Megaphone } from "lucide-react";
import { SPONSOR_PLACEMENTS } from "@shared/arena";
import PublicLayout from "@/components/site/PublicLayout";
import { EmptyState, ErrorNotice, PageHeading, SectionTitle, SkeletonBlock } from "@/components/site/Primitives";
import { SponsorBanner } from "@/components/SponsorBanner";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";

type Placement = (typeof SPONSOR_PLACEMENTS)[number];
/** Fields `sponsors.list()` returns (the DB path spreads untyped rows, so the inferred output is narrower than the data). */
type SponsorView = { id: number; name: string; mark: string; logoUrl: string | null; websiteUrl?: string | null; tier: string; tone: string; clanId: number | null; campaignCount: number };

const PLACEMENT_COPY: Record<Placement, { label: string; detail: string; href: string }> = {
  tournament: { label: "Tournament", detail: "Presenting slot on tournament pages, registration, and the match room header.", href: "/tournaments" },
  bracket: { label: "Bracket", detail: "Native module inside the live bracket during key match windows.", href: "/tournaments" },
  clan: { label: "Clan", detail: "Organisation profile placement with a path to sponsored roster activations.", href: "/clans" },
  landing: { label: "Landing", detail: "Homepage hero and the sponsors page banner.", href: "/" },
};

const TIER_TONE: Record<string, string> = {
  presenting: "border-lime-300/50 bg-lime-300/15 text-lime-200",
  partner: "border-sky-300/40 bg-sky-300/10 text-sky-200",
  supporting: "border-amber-300/40 bg-amber-300/10 text-amber-200",
};

const INQUIRY_MAILTO = "mailto:hello@menoarena.gg?subject=Partner%20inquiry%20%E2%80%94%20Meno%20Arena&body=Hi%20Meno%20Arena%2C%0A%0AWe%27d%20like%20to%20talk%20about%20a%20partnership.%0A%0ABrand%3A%0APlacements%20of%20interest%3A%0ABudget%20range%3A%0A";

/** `/sponsors` — partner directory from `sponsors.list()` and live campaign inventory from `sponsors.featured()`. */
export default function SponsorsPage() {
  const landing = trpc.sponsors.featured.useQuery({ placement: "landing" });
  const campaigns = trpc.sponsors.featured.useQuery({});
  const sponsors = trpc.sponsors.list.useQuery();
  const partners = (sponsors.data ?? []) as SponsorView[];

  const byPlacement = (placement: Placement) => (campaigns.data ?? []).filter(campaign => campaign.placement === placement);

  return (
    <PublicLayout>
      <div className="page-shell py-12 md:py-16">
        <PageHeading eyebrow="Partner activation" title="Sponsor space, without the noise." description="Campaign surfaces built into tournaments, brackets, clan profiles, and the landing page — context-aware modules, not generic ad slots." action={<Button asChild className="bg-lime-300 text-black hover:bg-lime-200"><a href={INQUIRY_MAILTO}><Mail className="h-4 w-4" /> Partner inquiry</a></Button>} />

        <div className="mt-10">
          {landing.isLoading ? <SkeletonBlock className="h-40" /> : landing.error ? <ErrorNotice message={landing.error.message} /> : landing.data?.length ? (
            <div className="space-y-4">{landing.data.map(campaign => <SponsorBanner key={campaign.id} campaign={campaign} />)}</div>
          ) : (
            <EmptyState icon={Megaphone} title="No presenting partner right now" description="The landing placement is open." action={<a href={INQUIRY_MAILTO} className="text-link text-sm text-white/80">Claim it</a>} />
          )}
        </div>

        <section className="mt-16">
          <SectionTitle eyebrow="Partners" title="Who backs the circuit" />
          <div className="mt-6">
            {sponsors.isLoading ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 3 }, (_, index) => <SkeletonBlock key={index} className="h-44" />)}</div>
            ) : sponsors.error ? (
              <ErrorNotice message={sponsors.error.message} />
            ) : !partners.length ? (
              <EmptyState icon={Handshake} title="No partners listed yet" description="Sponsors appear here once their campaigns go live." action={<a href={INQUIRY_MAILTO} className="text-link text-sm text-white/80">Become the first</a>} />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {partners.map(sponsor => (
                  <article key={sponsor.id} className="flex flex-col rounded-3xl border border-white/10 bg-white/[0.03] p-5 transition-colors hover:border-lime-300/40">
                    <div className="flex items-start justify-between gap-3">
                      <div className="grid h-14 w-14 place-items-center overflow-hidden rounded-full border border-white/15 bg-[#0d110d] font-mono text-sm font-bold tracking-[0.16em] text-white">
                        {sponsor.logoUrl ? <img src={sponsor.logoUrl} alt={sponsor.name} className="h-full w-full object-cover" loading="lazy" /> : sponsor.mark}
                      </div>
                      <span className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-[0.16em]", TIER_TONE[sponsor.tier] ?? TIER_TONE.supporting)}>{sponsor.tier === "presenting" && <BadgeCheck className="h-3 w-3" />}{sponsor.tier}</span>
                    </div>
                    <h3 className="mt-4 font-display text-xl font-semibold tracking-[-0.03em] text-white">{sponsor.name}</h3>
                    <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.16em] text-white/40">{sponsor.campaignCount} active campaign{sponsor.campaignCount === 1 ? "" : "s"}</p>
                    <div className="mt-auto flex items-center justify-between gap-3 border-t border-white/10 pt-4">
                      {sponsor.websiteUrl ? <a href={sponsor.websiteUrl} target="_blank" rel="noopener noreferrer sponsored" className="inline-flex items-center gap-1.5 text-sm text-white/70 hover:text-lime-300">Visit site <ExternalLink className="h-3.5 w-3.5" /></a> : <span className="text-sm text-white/35">No site listed</span>}
                      {sponsor.clanId ? <Link href={`/clans/${sponsor.clanId}`} className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.14em] text-white/50 hover:text-lime-300">Clan partner <ArrowUpRight className="h-3 w-3" /></Link> : null}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="mt-16">
          <SectionTitle eyebrow="Activation map" title="Built into competitive moments" action={<Link href="/arena" className="text-link inline-flex items-center gap-2 text-sm text-white/80">Community layer <ArrowUpRight size={15} /></Link>} />
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            {SPONSOR_PLACEMENTS.map(placement => {
              const entries = byPlacement(placement);
              const copy = PLACEMENT_COPY[placement];
              return (
                <div key={placement} className="rounded-3xl border border-white/10 bg-white/[0.02] p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-white/40"><Layers className="mr-1.5 inline h-3 w-3" />{copy.label} placement</p>
                      <p className="mt-2 text-sm leading-6 text-white/55">{copy.detail}</p>
                    </div>
                    <Link href={copy.href} className="shrink-0 font-mono text-[10px] uppercase tracking-[0.14em] text-white/50 hover:text-lime-300">See surface</Link>
                  </div>
                  <div className="mt-4 space-y-3">
                    {campaigns.isLoading ? <SkeletonBlock className="h-24" /> : entries.length ? entries.map(campaign => <SponsorBanner key={campaign.id} campaign={campaign} compact />) : <p className="rounded-2xl border border-dashed border-white/10 px-4 py-5 text-center font-mono text-[10px] uppercase tracking-[0.16em] text-white/35">Open inventory</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="mt-16 rounded-3xl border border-lime-300/20 bg-[linear-gradient(135deg,rgba(216,255,98,0.08),transparent_55%)] p-6 md:p-10">
          <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
            <div>
              <p className="section-label">Partner with Meno Arena</p>
              <h2 className="font-display text-3xl font-semibold tracking-[-0.05em] text-white md:text-4xl">Put your brand in the moments players come back for.</h2>
              <p className="mt-3 max-w-xl text-sm leading-7 text-white/55">Tell us the placements you want and the titles you care about. We reply from the circuit desk with a deck and the current inventory.</p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row md:flex-col">
              <Button asChild className="bg-lime-300 text-black hover:bg-lime-200"><a href={INQUIRY_MAILTO}><Mail className="h-4 w-4" /> Email the circuit desk</a></Button>
              <Button asChild variant="outline" className="border-white/15 text-white hover:bg-white/10"><Link href="/arena">Explore the community layer</Link></Button>
            </div>
          </div>
        </section>
      </div>
    </PublicLayout>
  );
}
