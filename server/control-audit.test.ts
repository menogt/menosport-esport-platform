import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(path, "utf8");

describe("interactive control audit", () => {
  it("keeps homepage controls pointed at concrete routes or explicit feedback", () => {
    const home = read("client/src/pages/Home.tsx");
    expect(home).not.toMatch(/href="#(all-tournaments|all-games|leaderboard|sponsors|register)"/);
    expect(home).toContain('href="/tournaments/live"');
    expect(home).toContain('href="/clans"');
    expect(home).toContain('href="/profile"');
    expect(home).toContain("<SiteHeader />");
    const accountMenu = read("client/src/components/site/AccountMenu.tsx");
    expect(accountMenu).toContain('href="/dashboard/player"');
    expect(accountMenu).toContain('href="/profile"');
    expect(accountMenu).toContain("loginHref(location)");
  });

  it("keeps sponsor, media, and game hub actions interactive", () => {
    const sponsorBanner = read("client/src/components/SponsorBanner.tsx");
    const media = read("client/src/pages/MediaPage.tsx");
    const gameHub = read("client/src/pages/GameHubPage.tsx");
    const matchCard = read("client/src/components/cards/MatchCard.tsx");
    const clanCard = read("client/src/components/cards/ClanCard.tsx");
    // Sponsor CTA opens the campaign URL when one exists and never dead-ends otherwise.
    expect(sponsorBanner).toContain("campaign.ctaUrl");
    expect(sponsorBanner).toContain("onClick");
    // Media grid opens a lightbox backed by media.byId with a like action.
    expect(media).toContain("setActiveMedia(item)");
    expect(media).toContain("trpc.media.byId.useQuery");
    expect(media).toContain("trpc.media.toggleLike.useMutation");
    // Game hub sections link through to team, clan, match, and media routes.
    expect(gameHub).toContain("/teams/${row.id}");
    expect(gameHub).toContain("<ClanCard");
    expect(clanCard).toContain("/clans/${clan.id}");
    expect(gameHub).toContain("<MatchCard");
    expect(matchCard).toContain("/matches/${match.id}");
    expect(gameHub).toContain("/media?item=${item.id}");
  });
});
