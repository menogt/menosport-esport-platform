import { Link, useParams } from "wouter";
import { toast } from "sonner";
import { ArrowLeft, BadgeCheck, Heart, HeartOff, Settings2, Shield, Swords, Trophy, Users } from "lucide-react";
import { formatCents, ordinal } from "@shared/arena";
import PublicLayout from "@/components/site/PublicLayout";
import { EmptyState, ErrorNotice, Panel, SkeletonBlock, Stat } from "@/components/site/Primitives";
import { ClanEmblem } from "@/components/cards/ClanCard";
import { TeamCard } from "@/components/cards/TeamCard";
import { GameThumb } from "@/components/GameThumb";
import { Button } from "@/components/ui/button";
import { LineupLockBadge, PersonAvatar, RoleBadge, SocialLinksRow, compactNumber, formatDate, parseClanSlug } from "@/components/orgs/OrgShared";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";

type Achievement = { id: number; title: string; placement: number | null; prizeCents: number; achievedAt: Date | string | null; tournamentId: number | null };
type Sponsor = { id: number; name: string; mark?: string | null; logoUrl?: string | null; websiteUrl?: string | null; tier?: string | null };

export default function ClanProfilePage() {
  const params = useParams<{ slug: string }>();
  const lookup = parseClanSlug(params.slug);
  const { isAuthenticated, loading: authLoading } = useAuth();
  const utils = trpc.useUtils();
  const clanQuery = trpc.clans.byId.useQuery(lookup ?? { tag: "-" }, { enabled: Boolean(lookup), retry: false });

  const refresh = () => Promise.all([utils.clans.byId.invalidate(), utils.clans.directory.invalidate(), utils.clans.leaderboard.invalidate()]);
  const follow = trpc.clans.follow.useMutation({ onSuccess: async () => { toast.success("Following clan"); await refresh(); }, onError: error => toast.error("Could not follow", { description: error.message }) });
  const unfollow = trpc.clans.unfollow.useMutation({ onSuccess: async () => { toast.message("Unfollowed clan"); await refresh(); }, onError: error => toast.error("Could not unfollow", { description: error.message }) });

  if (!lookup || (clanQuery.error && clanQuery.error.data?.code === "NOT_FOUND")) {
    return (
      <PublicLayout>
        <div className="page-shell py-16">
          <EmptyState icon={Shield} title="No clan found." description="That organisation may have been removed, or the tag is misspelled." action={<Button asChild className="bg-lime-300 text-black hover:bg-lime-200"><Link href="/clans">Back to the directory</Link></Button>} />
        </div>
      </PublicLayout>
    );
  }

  if (clanQuery.error) {
    return <PublicLayout><div className="page-shell py-16"><ErrorNotice message={clanQuery.error.message} /></div></PublicLayout>;
  }

  const clan = clanQuery.data;
  if (!clan) {
    return (
      <PublicLayout>
        <div className="page-shell py-12 md:py-16">
          <SkeletonBlock className="h-64" />
          <div className="mt-6 grid gap-3 md:grid-cols-5">{Array.from({ length: 5 }).map((_, index) => <SkeletonBlock key={index} className="h-24" />)}</div>
          <div className="mt-6 grid gap-6 lg:grid-cols-[1.3fr_1fr]"><SkeletonBlock className="h-80" /><SkeletonBlock className="h-80" /></div>
        </div>
      </PublicLayout>
    );
  }

  const viewer = clan.viewer;
  const teams = clan.teams ?? [];
  const achievements = (clan.achievements ?? []) as unknown as Achievement[];
  const members = clan.members ?? [];
  const sponsors = (clan.sponsors ?? []) as unknown as Sponsor[];
  const rivalries = clan.rivalries ?? [];
  const games = Array.from(new Set(teams.map(team => team.game)));
  const busy = follow.isPending || unfollow.isPending;

  const toggleFollow = () => {
    if (clan.isFollowing) unfollow.mutate({ clanId: clan.id });
    else follow.mutate({ clanId: clan.id });
  };

  return (
    <PublicLayout>
      <section className="relative isolate overflow-hidden border-b border-white/10">
        {clan.bannerUrl ? <img src={clan.bannerUrl} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-35" /> : <div className="absolute inset-0 -z-10 bg-[linear-gradient(135deg,#142b2b_0%,#0f1719_52%,#252b16_100%)]" />}
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(11,13,14,0.2),rgba(11,13,14,0.95))]" />
        <div className="page-shell py-12 md:py-16">
          <Link href="/clans" className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-white/45 hover:text-lime-300"><ArrowLeft className="h-3.5 w-3.5" /> Clan directory</Link>
          <div className="mt-8 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="flex items-end gap-5">
              <ClanEmblem clan={clan} size="xl" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-white/45">
                  <span>{clan.tag}</span><span>·</span><span>{clan.region ?? "Global"}</span>
                  {clan.foundedYear && <><span>·</span><span>est. {clan.foundedYear}</span></>}
                  {clan.verified ? <span className="inline-flex items-center gap-1 rounded-full border border-lime-300/40 bg-lime-300/10 px-2 py-0.5 text-lime-200"><BadgeCheck className="h-3 w-3" />Verified org</span> : <span className="rounded-full border border-white/10 px-2 py-0.5 text-white/40">Unverified</span>}
                </div>
                <h1 className="mt-3 font-display text-4xl font-semibold tracking-[-0.06em] text-white md:text-6xl">{clan.name}</h1>
                {clan.bio && <p className="mt-3 max-w-xl text-sm leading-7 text-white/60">{clan.bio}</p>}
                <SocialLinksRow socials={clan.socialLinks} className="mt-4" />
                {games.length ? <div className="mt-4 flex flex-wrap items-center gap-1.5"><span className="mr-1 font-mono text-[9px] uppercase tracking-[0.16em] text-white/35">{teams.length} roster{teams.length === 1 ? "" : "s"}</span>{games.map(game => <GameThumb key={game} game={game} />)}</div> : null}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {!authLoading && !isAuthenticated ? (
                <Button asChild className="bg-lime-300 text-black hover:bg-lime-200"><Link href="/login"><Heart className="mr-2 h-4 w-4" />Sign in to follow</Link></Button>
              ) : (
                <Button onClick={toggleFollow} disabled={busy || authLoading} className={clan.isFollowing ? "border border-white/15 bg-transparent text-white hover:bg-white/10" : "bg-lime-300 text-black hover:bg-lime-200"}>
                  {clan.isFollowing ? <HeartOff className="mr-2 h-4 w-4" /> : <Heart className="mr-2 h-4 w-4" />}
                  {busy ? "Saving…" : clan.isFollowing ? "Following" : "Follow"}
                </Button>
              )}
              {viewer?.canManage && <Button asChild variant="outline" className="border-white/15 bg-transparent text-white hover:bg-white/10"><Link href="/dashboard/clan"><Settings2 className="mr-2 h-4 w-4" />Manage clan</Link></Button>}
            </div>
          </div>
        </div>
      </section>

      <div className="page-shell py-10 md:py-14">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Stat label="Trophies" value={<span className="inline-flex items-center gap-2"><Trophy className="h-5 w-5 text-lime-300" />{clan.stats.trophies}</span>} />
          <Stat label="Prize earnings" value={formatCents(clan.stats.prizeEarningsCents)} />
          <Stat label="Followers" value={compactNumber(clan.followerCount)} hint={clan.isFollowing ? "You follow this clan" : undefined} />
          <Stat label="Record" value={`${clan.stats.wins}–${clan.stats.losses}`} hint={`${clan.stats.winRate}% win rate across rosters`} />
          <Stat label="Staff" value={members.length} hint={`Owner ${members.find(member => member.role === "owner")?.name ?? "—"}`} />
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
          <div className="space-y-6">
            <Panel eyebrow="Teams" title={`${teams.length} competitive roster${teams.length === 1 ? "" : "s"}`}>
              {teams.length ? (
                <div className="space-y-4">
                  {teams.map(team => (
                    <div key={team.id} className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3">
                      <TeamCard team={{ ...team, clan: { id: clan.id, name: clan.name, tag: clan.tag, verified: clan.verified } }} href={`/teams/${team.id}`} className="border-0 bg-transparent p-1 hover:border-0" />
                      <div className="mt-2 flex flex-wrap items-center gap-2 px-1">
                        <LineupLockBadge lockedAt={team.lineupLockedAt} />
                        {team.roster.length ? team.roster.map(member => (
                          <span key={member.userId} className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2 py-1 font-mono text-[10px] text-white/60">
                            <PersonAvatar name={member.name} avatarUrl={member.avatarUrl} className="h-5 w-5 rounded-full text-[8px]" />
                            {member.handle ?? member.name}
                            {member.role === "captain" && <span className="text-lime-300">C</span>}
                          </span>
                        )) : <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/35">No public roster</span>}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState icon={Users} title="No teams linked yet." description="Teams join a clan from their team desk or by invitation." className="py-8" />
              )}
            </Panel>

            <Panel eyebrow="Trophy case" title={`${achievements.length} placement${achievements.length === 1 ? "" : "s"}`}>
              {achievements.length ? (
                <ul className="divide-y divide-white/[0.06]">
                  {achievements.map(achievement => (
                    <li key={achievement.id} className="flex flex-wrap items-center gap-3 py-3">
                      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl font-mono text-xs font-bold ${achievement.placement === 1 ? "bg-lime-300 text-black" : "bg-white/[0.08] text-white/70"}`}>{achievement.placement ? ordinal(achievement.placement) : "—"}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-white/85">{achievement.title}</p>
                        <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-white/35">{formatDate(achievement.achievedAt)}{achievement.tournamentId ? " · " : ""}{achievement.tournamentId ? <Link href={`/tournaments/${achievement.tournamentId}`} className="text-lime-300 hover:underline">View tournament</Link> : null}</p>
                      </div>
                      <span className="font-mono text-xs font-bold text-white/80">{achievement.prizeCents ? formatCents(achievement.prizeCents) : "—"}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState icon={Trophy} title="No placements recorded yet." className="py-8" />
              )}
            </Panel>
          </div>

          <div className="space-y-6">
            <Panel eyebrow="Staff" title="Organisation members">
              {members.length ? (
                <ul className="divide-y divide-white/[0.06]">
                  {members.map(member => (
                    <li key={member.userId} className="flex items-center gap-3 py-3">
                      <PersonAvatar name={member.name} avatarUrl={member.avatarUrl} className={member.role === "owner" ? "bg-lime-300 text-black" : undefined} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-white/85">{member.name}</p>
                        <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-white/35">{member.handle ? `@${member.handle} · ` : ""}since {formatDate(member.joinedAt, { month: "short", year: "numeric" })}</p>
                      </div>
                      <RoleBadge role={member.role} />
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState title="No staff listed." className="py-8" />
              )}
            </Panel>

            <Panel eyebrow="Rivalries" title="Head to head">
              {rivalries.length ? (
                <ul className="divide-y divide-white/[0.06]">
                  {rivalries.map(rivalry => (
                    <li key={rivalry.clan.id} className="flex items-center gap-3 py-3">
                      <Swords className="h-4 w-4 shrink-0 text-white/35" />
                      <Link href={`/clans/${rivalry.clan.id}`} className="min-w-0 flex-1 truncate text-sm font-semibold text-white/85 hover:text-lime-200">{rivalry.clan.name} <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/35">{rivalry.clan.tag}</span></Link>
                      <span className="font-mono text-xs font-bold text-white/80">{rivalry.wins}–{rivalry.losses} <span className="text-white/35">/ {rivalry.matches}</span></span>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState title="No rivalries yet." description="Completed matches against other clans build this list." className="py-8" />
              )}
            </Panel>

            <Panel eyebrow="Partners" title="Sponsors">
              {sponsors.length ? (
                <ul className="space-y-2">
                  {sponsors.map(sponsor => (
                    <li key={sponsor.id} className="flex items-center gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-white/[0.08] font-mono text-[10px] font-bold text-white/70">{sponsor.logoUrl ? <img src={sponsor.logoUrl} alt={sponsor.name} className="h-full w-full object-cover" /> : (sponsor.mark ?? sponsor.name.slice(0, 2)).toUpperCase().slice(0, 3)}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-white/85">{sponsor.name}</p>
                        <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-white/35">{sponsor.tier ?? "partner"}</p>
                      </div>
                      {sponsor.websiteUrl && <a href={sponsor.websiteUrl} target="_blank" rel="noreferrer" className="text-link">Visit</a>}
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState title="No sponsors attached." description="Partner placements for this clan will appear here." action={<Link href="/sponsors" className="text-link">Sponsor packages</Link>} className="py-8" />
              )}
            </Panel>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
