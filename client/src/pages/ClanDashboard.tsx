import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "wouter";
import { toast } from "sonner";
import { ArrowLeft, BadgeCheck, Check, ExternalLink, Globe2, Heart, Plus, Shield, Trash2, Trophy, UserPlus, Users, X } from "lucide-react";
import { CLAN_ROLES, formatCents, ordinal, type ClanRole } from "@shared/arena";
import DashboardLayout from "@/components/DashboardLayout";
import { ClanEmblem } from "@/components/cards/ClanCard";
import { TeamCard } from "@/components/cards/TeamCard";
import { GameThumb } from "@/components/GameThumb";
import { EmptyState, ErrorNotice, Panel, SkeletonBlock, Stat } from "@/components/site/Primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AssetUploadField, LineupLockBadge, OverlayCard, PersonAvatar, REGIONS, RoleBadge, SOCIAL_KEYS, SOCIAL_LABELS, SocialLinksRow, compactNumber, fieldClass, formatDate, selectClass, type SocialMap } from "@/components/orgs/OrgShared";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { celebrate } from "@/fx/moments";
import { FX_COLORS } from "@/fx/motion";
import { fx } from "@/fx/particles";

const initialForm = { name: "", tag: "", region: "SEA", bio: "", foundedYear: String(new Date().getFullYear()), socials: "" };
const emptySocials: Required<SocialMap> = { twitter: "", instagram: "", youtube: "", tiktok: "", discord: "" };
const describeError = (title: string) => (error: { message: string }) => toast.error(title, { description: error.message });

type Achievement = { id: number; title: string; placement: number | null; prizeCents: number; achievedAt: Date | string | null; tournamentId: number | null };
type Sponsor = { id: number; name: string; tier?: string | null; websiteUrl?: string | null; active?: boolean };

export default function ClanDashboard() {
  const utils = trpc.useUtils();
  const clansQuery = trpc.clans.mine.useQuery();
  const incomingQuery = trpc.clans.invites.mine.useQuery();
  const myClans = clansQuery.data ?? [];

  const [selectedId, setSelectedId] = useState<number | null>(null);
  useEffect(() => {
    if (myClans.length && (selectedId === null || !myClans.some(clan => clan.id === selectedId))) setSelectedId(myClans[0]!.id);
  }, [myClans, selectedId]);

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(initialForm);
  const createClan = trpc.clans.create.useMutation({
    onSuccess: async created => {
      celebrate({ tone: "join", title: created.name, detail: "Your clan is ready for teams and staff." });
      setForm(initialForm);
      setShowCreate(false);
      await utils.clans.mine.invalidate();
      if (created?.id) setSelectedId(created.id);
    },
    onError: describeError("Clan creation failed"),
  });

  const respondIncoming = trpc.clans.invites.respond.useMutation({
    onSuccess: async (result, variables) => {
      if (variables.accept) celebrate({ tone: "join", title: result.clan.name, detail: `${result.team ? result.team.name : "You"} joined the clan.` });
      else toast.message("Invite declined");
      await Promise.all([utils.clans.invites.mine.invalidate(), utils.clans.mine.invalidate(), utils.teams.mine.invalidate(), utils.clans.dashboard.invalidate()]);
    },
    onError: describeError("Could not respond to invite"),
  });

  return (
    <DashboardLayout>
      <div className="min-h-screen px-5 py-8 text-white sm:px-8 lg:px-12">
        <div className="mx-auto max-w-[1200px] space-y-8">
          <header className="flex flex-col justify-between gap-5 border-b border-white/[0.08] pb-7 sm:flex-row sm:items-end">
            <div>
              <Link href="/dashboard/player"><Button variant="ghost" className="mb-5 -ml-3 gap-2 px-3 text-xs text-white/70 hover:bg-white/[0.05] hover:text-white"><ArrowLeft className="h-3.5 w-3.5" />Back to overview</Button></Link>
              <p className="text-xs font-bold text-brand-300">Organization control / clan desk</p>
              <h1 className="mt-3 text-4xl font-semibold">Build the house behind the signal.</h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-white/70">Create a clan identity, connect competitive teams, manage staff, and give every roster a clearer place to grow.</p>
            </div>
            <Button onClick={() => setShowCreate(true)} className="bg-brand-300 text-ink hover:bg-brand-200"><Plus className="mr-2 h-4 w-4" />Create clan</Button>
          </header>

          {incomingQuery.data?.length ? (
            <Panel eyebrow="Incoming" title={`${incomingQuery.data.length} clan invite${incomingQuery.data.length === 1 ? "" : "s"} waiting for you`} className="border-brand-300/20">
              <ul className="divide-y divide-white/[0.06]">
                {incomingQuery.data.map(invite => (
                  <li key={invite.id} className="flex flex-wrap items-center gap-3 py-3">
                    {invite.clan ? <ClanEmblem clan={invite.clan} size="sm" /> : null}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-white/85">{invite.clan?.name ?? "A clan"} <span className="text-xs text-white/65">[{invite.clan?.tag}]</span>{invite.clan?.verified && <BadgeCheck className="ml-1 inline h-3.5 w-3.5 text-brand-300" />}</p>
                      <p className="mt-0.5 text-xs text-white/70">{invite.team ? <>{invite.inviter.name} invited your team <strong className="text-white/70">{invite.team.name}</strong> to join the clan</> : <>{invite.inviter.name} invited you as <RoleBadge role={invite.role} /></>}{invite.message ? ` — “${invite.message}”` : ""}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" disabled={respondIncoming.isPending} onClick={() => respondIncoming.mutate({ inviteId: invite.id, accept: true })} className="bg-brand-300 text-ink hover:bg-brand-200"><Check className="mr-1 h-3.5 w-3.5" />Accept</Button>
                      <Button size="sm" variant="outline" disabled={respondIncoming.isPending} onClick={() => respondIncoming.mutate({ inviteId: invite.id, accept: false })} className="border-white/10 bg-transparent text-white/70 hover:bg-white/[0.06]"><X className="mr-1 h-3.5 w-3.5" />Decline</Button>
                    </div>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}

          {clansQuery.error ? <ErrorNotice message={clansQuery.error.message} /> : clansQuery.isLoading ? (
            <div className="grid gap-5 lg:grid-cols-[1fr_0.42fr]"><SkeletonBlock className="h-72" /><SkeletonBlock className="h-72" /></div>
          ) : myClans.length ? (
            <>
              {myClans.length > 1 && (
                <div className="flex flex-wrap gap-2">
                  {myClans.map(clan => (
                    <button key={clan.id} type="button" onClick={() => setSelectedId(clan.id)} className={cn("flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors", selectedId === clan.id ? "border-brand-300 bg-brand-300 text-ink" : "border-white/10 bg-white/[0.03] text-white/65 hover:border-white/25 hover:text-white")}>
                      <span>{clan.tag}</span><span className="hidden sm:inline">· {clan.name}</span><span className="opacity-60">· {clan.myRole}</span>
                    </button>
                  ))}
                </div>
              )}
              {selectedId && <ClanWorkspace key={selectedId} clanId={selectedId} />}
            </>
          ) : (
            <EmptyState icon={Shield} title="No clan identity yet." description="Create an organisation to coordinate teams, staff, sponsors, and your long-term competitive signal." action={<Button onClick={() => setShowCreate(true)} className="bg-brand-300 text-ink hover:bg-brand-200"><Plus className="mr-2 h-4 w-4" />Create your clan</Button>} />
          )}

          <OverlayCard open={showCreate} onClose={() => setShowCreate(false)} eyebrow="New clan" title="Name the organisation" wide>
            <form className="space-y-4" onSubmit={event => { event.preventDefault(); createClan.mutate({ name: form.name, tag: form.tag, region: form.region || undefined, bio: form.bio || undefined, socials: form.socials || undefined, foundedYear: form.foundedYear ? Number(form.foundedYear) : undefined }); }}>
              <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
                <div><Label className="text-white/65">Clan name</Label><Input required minLength={2} maxLength={60} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} className={fieldClass} placeholder="Axiom Collective" /></div>
                <div><Label className="text-white/65">Tag</Label><Input required minLength={2} maxLength={8} value={form.tag} onChange={event => setForm({ ...form, tag: event.target.value.toUpperCase() })} className={fieldClass} placeholder="AXM" /></div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div><Label className="text-white/65">Region</Label><select value={form.region} onChange={event => setForm({ ...form, region: event.target.value })} className={selectClass}><option value="">Global</option>{REGIONS.map(code => <option key={code} value={code}>{code}</option>)}</select></div>
                <div><Label className="text-white/65">Founded year</Label><Input type="number" min={1900} max={2100} value={form.foundedYear} onChange={event => setForm({ ...form, foundedYear: event.target.value })} className={fieldClass} /></div>
              </div>
              <div><Label className="text-white/65">Identity note</Label><Textarea maxLength={600} value={form.bio} onChange={event => setForm({ ...form, bio: event.target.value })} className={cn(fieldClass, "min-h-20")} placeholder="The line we hold." /></div>
              <div><Label className="text-white/65">Social / Discord link</Label><Input maxLength={300} value={form.socials} onChange={event => setForm({ ...form, socials: event.target.value })} className={fieldClass} placeholder="discord.com/invite/axiom" /></div>
              <div className="flex justify-end gap-2 pt-3">
                <Button type="button" variant="ghost" onClick={() => setShowCreate(false)} className="text-white/70">Cancel</Button>
                <Button disabled={createClan.isPending} type="submit" className="bg-brand-300 text-ink hover:bg-brand-200">{createClan.isPending ? "Creating…" : "Create clan"}</Button>
              </div>
            </form>
          </OverlayCard>
        </div>
      </div>
    </DashboardLayout>
  );
}

// ---------------------------------------------------------------------------
// Per-clan workspace
// ---------------------------------------------------------------------------

function ClanWorkspace({ clanId }: { clanId: number }) {
  const { user: me } = useAuth();
  const utils = trpc.useUtils();
  const dashboardQuery = trpc.clans.dashboard.useQuery({ clanId });
  const data = dashboardQuery.data;
  const canManage = Boolean(data?.viewer.canManage);
  const isOwner = Boolean(data?.viewer.isOwner);
  const invitesQuery = trpc.clans.invites.forClan.useQuery({ clanId }, { enabled: canManage, retry: false });
  const myTeamsQuery = trpc.teams.mine.useQuery(undefined, { enabled: canManage });

  const refresh = () => Promise.all([utils.clans.dashboard.invalidate({ clanId }), utils.clans.mine.invalidate(), utils.clans.byId.invalidate(), utils.clans.directory.invalidate(), utils.clans.leaderboard.invalidate()]);
  const refreshInvites = () => Promise.all([utils.clans.invites.forClan.invalidate({ clanId }), utils.clans.dashboard.invalidate({ clanId })]);

  const [showInvite, setShowInvite] = useState(false);
  const [showBranding, setShowBranding] = useState(false);

  const revokeInvite = trpc.clans.invites.revoke.useMutation({ onSuccess: async () => { toast.message("Invite revoked"); await refreshInvites(); }, onError: describeError("Could not revoke invite") });
  const respondRequest = trpc.clans.invites.respond.useMutation({
    onSuccess: async (result, variables) => { if (variables.accept) celebrate({ tone: "join", title: result.team?.name ?? "New team", detail: "Joined the clan." }); else toast.message("Request declined"); await Promise.all([refreshInvites(), refresh()]); },
    onError: describeError("Could not respond to request"),
  });
  const setRole = trpc.clans.members.setRole.useMutation({ onSuccess: async () => { toast.success("Role updated"); await refresh(); }, onError: describeError("Role change failed") });
  const removeMember = trpc.clans.members.remove.useMutation({ onSuccess: async () => { toast.success("Member removed"); await refresh(); }, onError: describeError("Could not remove member") });
  const leaveClan = trpc.clans.members.remove.useMutation({ onSuccess: async () => { toast.success("You left the clan"); await Promise.all([utils.clans.mine.invalidate(), utils.dashboard.player.invalidate()]); }, onError: describeError("Could not leave the clan") });
  const removeTeam = trpc.clans.removeTeam.useMutation({ onSuccess: async () => { toast.success("Team removed from clan"); await Promise.all([refresh(), utils.teams.mine.invalidate()]); }, onError: describeError("Could not remove team") });

  if (dashboardQuery.error) return <ErrorNotice message={dashboardQuery.error.message} />;
  if (!data) return <div className="grid gap-5 lg:grid-cols-[1fr_0.42fr]"><SkeletonBlock className="h-72" /><SkeletonBlock className="h-72" /></div>;

  const { clan, teams, members, stats } = data;
  const achievements = (data.achievements ?? []) as unknown as Achievement[];
  const sponsors = (data.sponsors ?? []) as unknown as Sponsor[];
  const pendingInvites = canManage ? (invitesQuery.data ?? data.pendingInvites ?? []) : [];
  const games = Array.from(new Set(teams.map(team => team.game)));

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[1fr_0.42fr]">
        <section className="relative overflow-hidden rounded-3xl bg-arena-panel p-7">
          {clan.bannerUrl && <img src={clan.bannerUrl} alt="" className="absolute inset-0 h-full w-full object-cover opacity-20" />}
          <div className="absolute -right-12 -top-24 h-72 w-72 rounded-full bg-brand-300/10 blur-3xl" />
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <ClanEmblem clan={clan} size="lg" />
              <div>
                <p className="flex flex-wrap items-center gap-2 text-2xl font-semibold">{clan.name}{clan.verified && <BadgeCheck className="h-5 w-5 text-brand-300" aria-label="Verified" />}</p>
                <p className="mt-1 text-sm text-white/70">{clan.tag} <span className="mx-1 text-white/20">/</span> founded {clan.foundedYear ?? "—"} <span className="mx-1 text-white/20">/</span> {clan.region ?? "Global"}</p>
              </div>
            </div>
            <Badge className="border-brand-300/20 bg-brand-300/10 text-brand-200">{(data.myRole ?? "member").toUpperCase()}</Badge>
          </div>
          <p className="relative mt-8 max-w-lg text-sm leading-6 text-white/65">{clan.bio || "Your clan identity is live. Add a clear point of view for the teams and players you want to attract."}</p>
          <SocialLinksRow socials={clan.socialLinks} className="relative mt-4" />
          <div className="relative mt-6 flex flex-wrap gap-2">
            <Badge className="border-white/10 bg-black/10 text-white/70"><Globe2 className="mr-1.5 h-3 w-3" />{clan.region || "Global"}</Badge>
            <Badge className={clan.verified ? "border-brand-300/20 bg-brand-300/10 text-brand-200" : "border-white/10 bg-black/10 text-white/70"}><Shield className="mr-1.5 h-3 w-3" />{clan.verified ? "Verified organisation" : "Verification pending"}</Badge>
            <Badge className="border-white/10 bg-black/10 text-white/70"><Heart className="mr-1.5 h-3 w-3" />{compactNumber(data.followerCount)} followers</Badge>
            <Button asChild size="sm" variant="ghost" className="h-6 px-2 text-xs text-white/70 hover:text-white"><Link href={`/clans/${clan.id}`}><ExternalLink className="mr-1 h-3 w-3" />Public profile</Link></Button>
          </div>
          {me && !isOwner && data.myRole && (
            <div className="relative mt-6">
              <Button size="sm" variant="outline" disabled={leaveClan.isPending} onClick={() => { if (window.confirm(`Leave ${clan.name}? You'll need a new invite to come back.`)) leaveClan.mutate({ clanId, userId: me.id }); }} className="border-white/10 bg-transparent text-white/70 hover:bg-white/[0.06]">{leaveClan.isPending ? "Leaving…" : "Leave clan"}</Button>
            </div>
          )}
          {canManage && (
            <div className="relative mt-6 flex flex-wrap gap-2">
              <Button size="sm" onClick={() => setShowBranding(true)} className="bg-white/10 text-white hover:bg-white/20">Edit branding</Button>
              <Button size="sm" variant="outline" onClick={() => setShowInvite(true)} className="border-white/10 bg-transparent text-white/70 hover:bg-white/[0.06]"><UserPlus className="mr-1.5 h-3.5 w-3.5" />Invite team or staff</Button>
            </div>
          )}
        </section>

        <div className="grid grid-cols-2 gap-3">
          <Stat label="Trophies" value={<span className="inline-flex items-center gap-2"><Trophy className="h-5 w-5 text-brand-300" />{stats.trophies}</span>} />
          <Stat label="Earnings" value={formatCents(stats.prizeEarningsCents)} />
          <Stat label="Record" value={`${stats.wins}–${stats.losses}`} hint={`${stats.winRate}% across rosters`} />
          <Stat label="Rosters" value={teams.length} hint={games.length ? games.join(", ") : "No teams yet"} />
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_0.8fr]">
        <div className="space-y-5">
          <Panel eyebrow="Teams" title={`${teams.length} linked roster${teams.length === 1 ? "" : "s"}`} action={canManage ? <Button onClick={() => setShowInvite(true)} variant="ghost" className="text-xs text-white/70 hover:bg-white/[0.05] hover:text-white"><Users className="mr-2 h-3.5 w-3.5" />Invite team</Button> : null}>
            {teams.length ? (
              <div className="space-y-3">
                {teams.map(team => (
                  <div key={team.id} className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-2">
                    <TeamCard team={{ ...team, clan: { id: clan.id, name: clan.name, tag: clan.tag, verified: clan.verified } }} href={`/teams/${team.id}`} className="min-w-0 flex-1 border-0 bg-transparent p-2 hover:border-0" />
                    <LineupLockBadge lockedAt={team.lineupLockedAt} />
                    {canManage && <Button size="sm" variant="ghost" disabled={removeTeam.isPending} onClick={() => { if (window.confirm(`Remove ${team.name} from ${clan.name}?`)) removeTeam.mutate({ clanId, teamId: team.id }); }} className="h-7 px-2 text-xs text-white/70 hover:text-red-200"><Trash2 className="h-3 w-3" /></Button>}
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState icon={Users} title="No teams linked yet." description="Invite a team by id, or accept a join request from a team desk." className="py-8" />
            )}
          </Panel>

          <Panel eyebrow="Staff" title={`${members.length} member${members.length === 1 ? "" : "s"}`}>
            {members.length ? (
              <ul className="divide-y divide-white/[0.06]">
                {members.map(member => {
                  const memberIsOwner = member.role === "owner" || member.userId === clan.ownerId;
                  return (
                    <li key={member.userId} className="flex flex-wrap items-center gap-3 py-3">
                      <PersonAvatar name={member.name} avatarUrl={member.avatarUrl} className={memberIsOwner ? "bg-brand-300 text-ink" : undefined} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-white/85">{member.name}{member.handle && <span className="ml-2 text-xs text-white/65">@{member.handle}</span>}</p>
                        <p className="mt-0.5 text-xs text-white/65">since {formatDate(member.joinedAt)}</p>
                      </div>
                      {isOwner && !memberIsOwner ? (
                        <select value={member.role} disabled={setRole.isPending} onChange={event => setRole.mutate({ clanId, userId: member.userId, role: event.target.value as ClanRole })} className={cn(selectClass, "mt-0 h-8 w-auto text-xs")}>
                          {CLAN_ROLES.filter(role => role !== "owner").map(role => <option key={role} value={role}>{role}</option>)}
                        </select>
                      ) : <RoleBadge role={member.role} />}
                      {canManage && !memberIsOwner && (
                        <Button size="sm" variant="ghost" disabled={removeMember.isPending} onClick={() => { if (window.confirm(`Remove ${member.name} from the clan?`)) removeMember.mutate({ clanId, userId: member.userId }); }} className="h-7 px-2 text-xs text-white/70 hover:text-red-200"><Trash2 className="h-3 w-3" /></Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : <EmptyState title="No staff listed yet." className="py-8" />}
          </Panel>
        </div>

        <div className="space-y-5">
          {canManage && (
            <Panel eyebrow="Pending" title={`${pendingInvites.length} invite${pendingInvites.length === 1 ? "" : "s"} & request${pendingInvites.length === 1 ? "" : "s"}`}>
              {invitesQuery.error ? <ErrorNotice message={invitesQuery.error.message} /> : pendingInvites.length ? (
                <ul className="divide-y divide-white/[0.06]">
                  {pendingInvites.map(invite => (
                    <li key={invite.id} className="flex flex-wrap items-center gap-3 py-3">
                      {invite.team ? <GameThumb game={invite.team.game} /> : null}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-white/85">{invite.team ? `${invite.team.name} [${invite.team.tag}]` : invite.user?.name ?? "Player"}{invite.user?.handle && <span className="ml-2 text-xs text-white/65">@{invite.user.handle}</span>}</p>
                        <p className="mt-0.5 text-xs text-white/65">{invite.kind === "team_request" ? "Requested to join" : invite.kind === "team" ? "Team invited" : <>Invited as <RoleBadge role={invite.role} /></>}, {formatDate(invite.createdAt)}, by {invite.inviter.name}</p>
                      </div>
                      {invite.kind === "team_request" ? (
                        <div className="flex gap-2">
                          <Button size="sm" disabled={respondRequest.isPending} onClick={() => respondRequest.mutate({ inviteId: invite.id, accept: true })} className="h-7 bg-brand-300 px-2 text-xs text-ink hover:bg-brand-200"><Check className="mr-1 h-3 w-3" />Accept</Button>
                          <Button size="sm" variant="ghost" disabled={respondRequest.isPending} onClick={() => respondRequest.mutate({ inviteId: invite.id, accept: false })} className="h-7 px-2 text-xs text-white/70 hover:text-red-200">Decline</Button>
                        </div>
                      ) : (
                        <Button size="sm" variant="ghost" disabled={revokeInvite.isPending} onClick={() => revokeInvite.mutate({ inviteId: invite.id })} className="h-7 px-2 text-xs text-white/70 hover:text-red-200">Revoke</Button>
                      )}
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-white/70">Nothing pending. Invite a team or staff member to grow the organisation.</p>}
            </Panel>
          )}

          <Panel eyebrow="Trophy case" title={`${achievements.length} placement${achievements.length === 1 ? "" : "s"}`}>
            {achievements.length ? (
              <ul className="divide-y divide-white/[0.06]">
                {achievements.map(achievement => (
                  <li key={achievement.id} className="flex items-center gap-3 py-3">
                    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-xs font-bold ${achievement.placement === 1 ? "bg-brand-300 text-ink" : "bg-white/[0.08] text-white/70"}`}>{achievement.placement ? ordinal(achievement.placement) : "—"}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-white/85">{achievement.title}</p>
                      <p className="mt-0.5 text-xs text-white/65">{formatDate(achievement.achievedAt)}</p>
                    </div>
                    <span className="text-xs font-bold text-white/80">{achievement.prizeCents ? formatCents(achievement.prizeCents) : "—"}</span>
                  </li>
                ))}
              </ul>
            ) : <EmptyState icon={Trophy} title="No placements yet." description="Tournament results for your teams accrue here." className="py-8" />}
          </Panel>

          <Panel eyebrow="Partners" title={`${sponsors.length} sponsor${sponsors.length === 1 ? "" : "s"}`}>
            {sponsors.length ? (
              <ul className="divide-y divide-white/[0.06]">
                {sponsors.map(sponsor => (
                  <li key={sponsor.id} className="flex items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-white/85">{sponsor.name}</p>
                      <p className="mt-0.5 text-xs text-white/65">{sponsor.tier ?? "partner"}{sponsor.active === false ? ", inactive" : ""}</p>
                    </div>
                    {sponsor.websiteUrl && <a href={sponsor.websiteUrl} target="_blank" rel="noreferrer" className="text-link">Visit</a>}
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-white/70">No sponsors attached. <Link href="/sponsors" className="text-brand-300 hover:underline">See sponsor packages</Link>.</p>}
          </Panel>
        </div>
      </div>

      {canManage && <ClanInviteDialog clanId={clanId} open={showInvite} onClose={() => setShowInvite(false)} linkedTeamIds={teams.map(team => team.id)} myTeams={(myTeamsQuery.data ?? []).map(team => ({ id: team.id, name: team.name, tag: team.tag, game: team.game, hasClan: Boolean(team.clan) }))} onDone={refreshInvites} />}
      {canManage && <ClanBrandingDialog clan={clan} open={showBranding} onClose={() => setShowBranding(false)} onDone={refresh} />}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Dialogs
// ---------------------------------------------------------------------------

function ClanInviteDialog({ clanId, open, onClose, linkedTeamIds, myTeams, onDone }: { clanId: number; open: boolean; onClose: () => void; linkedTeamIds: number[]; myTeams: Array<{ id: number; name: string; tag: string; game: string; hasClan: boolean }>; onDone: () => Promise<unknown> }) {
  const [mode, setMode] = useState<"team" | "staff">("team");
  const [teamChoice, setTeamChoice] = useState("");
  const [teamIdInput, setTeamIdInput] = useState("");
  const [staffKind, setStaffKind] = useState<"handle" | "userId">("handle");
  const [staffTarget, setStaffTarget] = useState("");
  const [role, setRole] = useState<ClanRole>("member");
  const [message, setMessage] = useState("");
  const invite = trpc.clans.invite.useMutation({
    onSuccess: async () => { fx.fromPress({ colors: [FX_COLORS.mint, FX_COLORS.text] }); toast.success("Invite sent"); setTeamChoice(""); setTeamIdInput(""); setStaffTarget(""); setMessage(""); await onDone(); onClose(); },
    onError: describeError("Invite failed"),
  });
  const availableTeams = myTeams.filter(team => !team.hasClan && !linkedTeamIds.includes(team.id));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (mode === "team") {
      const teamId = Number(teamChoice || teamIdInput.trim());
      if (!Number.isInteger(teamId) || teamId <= 0) { toast.error("Pick a team or enter a numeric team id."); return; }
      invite.mutate({ clanId, teamId, message: message || undefined });
      return;
    }
    const value = staffTarget.trim();
    if (!value) return;
    if (staffKind === "userId") {
      const userId = Number(value);
      if (!Number.isInteger(userId) || userId <= 0) { toast.error("Enter a numeric user id."); return; }
      invite.mutate({ clanId, userId, role, message: message || undefined });
    } else invite.mutate({ clanId, handle: value.replace(/^@/, ""), role, message: message || undefined });
  };

  return (
    <OverlayCard open={open} onClose={onClose} eyebrow="Invite" title={mode === "team" ? "Bring a team under the banner" : "Add staff to the organisation"}>
      <div className="flex gap-2">
        {(["team", "staff"] as const).map(option => <button key={option} type="button" onClick={() => setMode(option)} className={cn("rounded-full border px-3 py-1.5 text-xs font-bold transition-colors", mode === option ? "border-brand-300 bg-brand-300 text-ink" : "border-white/10 bg-white/[0.03] text-white/65 hover:text-white")}>{option === "team" ? "Team" : "Staff"}</button>)}
      </div>
      <form className="mt-4 space-y-4" onSubmit={submit}>
        {mode === "team" ? (
          <>
            {availableTeams.length ? <div><Label className="text-white/65">Your unaffiliated teams</Label><select value={teamChoice} onChange={event => { setTeamChoice(event.target.value); if (event.target.value) setTeamIdInput(""); }} className={selectClass}><option value="">Choose a team…</option>{availableTeams.map(team => <option key={team.id} value={team.id}>{team.name} [{team.tag}], {team.game}</option>)}</select></div> : null}
            <div><Label className="text-white/65">Or a team id</Label><Input value={teamIdInput} onChange={event => { setTeamIdInput(event.target.value); if (event.target.value) setTeamChoice(""); }} className={fieldClass} placeholder="Team id from its public profile URL" inputMode="numeric" /></div>
            <p className="text-xs leading-5 text-white/65">The team's owner or captain receives the invite and accepts it from their team desk.</p>
          </>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
              <div><Label className="text-white/65">Find by</Label><select value={staffKind} onChange={event => setStaffKind(event.target.value as typeof staffKind)} className={selectClass}><option value="handle">Handle</option><option value="userId">User id</option></select></div>
              <div><Label className="text-white/65">{staffKind === "handle" ? "Player handle" : "User id"}</Label><Input required value={staffTarget} onChange={event => setStaffTarget(event.target.value)} className={fieldClass} placeholder={staffKind === "handle" ? "KASTELLAN" : "42"} /></div>
            </div>
            <div><Label className="text-white/65">Role</Label><select value={role} onChange={event => setRole(event.target.value as ClanRole)} className={selectClass}>{CLAN_ROLES.filter(option => option !== "owner").map(option => <option key={option} value={option}>{option}</option>)}</select></div>
          </>
        )}
        <div><Label className="text-white/65">Message (optional)</Label><Textarea maxLength={300} value={message} onChange={event => setMessage(event.target.value)} className={cn(fieldClass, "min-h-20")} /></div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose} className="text-white/70">Cancel</Button>
          <Button type="submit" disabled={invite.isPending} className="bg-brand-300 text-ink hover:bg-brand-200">{invite.isPending ? "Sending…" : "Send invite"}</Button>
        </div>
      </form>
    </OverlayCard>
  );
}

type ClanForBranding = { id: number; name: string; tag: string; region: string | null; bio: string | null; foundedYear: number | null; socials: string | null; logoUrl: string | null; bannerUrl: string | null; socialLinks: Record<string, string | undefined> };

function ClanBrandingDialog({ clan, open, onClose, onDone }: { clan: ClanForBranding; open: boolean; onClose: () => void; onDone: () => Promise<unknown> }) {
  const initial = useMemo(() => ({
    name: clan.name, tag: clan.tag, region: clan.region ?? "", bio: clan.bio ?? "", foundedYear: clan.foundedYear ? String(clan.foundedYear) : "", socials: clan.socials ?? "", logoUrl: clan.logoUrl ?? "", bannerUrl: clan.bannerUrl ?? "",
    socialLinks: { ...emptySocials, ...Object.fromEntries(SOCIAL_KEYS.map(key => [key, clan.socialLinks?.[key] ?? ""])) } as Required<SocialMap>,
  }), [clan]);
  const [form, setForm] = useState(initial);
  useEffect(() => { if (open) setForm(initial); }, [open, initial]);

  const update = trpc.clans.update.useMutation({
    onSuccess: async () => { toast.success("Branding saved"); await onDone(); onClose(); },
    onError: describeError("Update failed"),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    update.mutate({
      clanId: clan.id,
      name: form.name !== initial.name ? form.name : undefined,
      tag: form.tag !== initial.tag ? form.tag : undefined,
      region: form.region !== initial.region ? form.region : undefined,
      bio: form.bio !== initial.bio ? form.bio : undefined,
      foundedYear: form.foundedYear !== initial.foundedYear ? (form.foundedYear ? Number(form.foundedYear) : null) : undefined,
      socials: form.socials !== initial.socials ? form.socials : undefined,
      logoUrl: form.logoUrl !== initial.logoUrl ? form.logoUrl : undefined,
      bannerUrl: form.bannerUrl !== initial.bannerUrl ? form.bannerUrl : undefined,
      socialLinks: SOCIAL_KEYS.some(key => form.socialLinks[key] !== initial.socialLinks[key]) ? form.socialLinks : undefined,
    });
  };

  return (
    <OverlayCard open={open} onClose={onClose} eyebrow="Branding" title="Organisation identity" wide>
      <form className="space-y-4" onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-[1fr_120px_140px]">
          <div><Label className="text-white/65">Clan name</Label><Input required minLength={2} maxLength={60} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} className={fieldClass} /></div>
          <div><Label className="text-white/65">Tag</Label><Input required minLength={2} maxLength={8} value={form.tag} onChange={event => setForm({ ...form, tag: event.target.value.toUpperCase() })} className={fieldClass} /></div>
          <div><Label className="text-white/65">Region</Label><select value={form.region} onChange={event => setForm({ ...form, region: event.target.value })} className={selectClass}><option value="">Global</option>{REGIONS.map(code => <option key={code} value={code}>{code}</option>)}</select></div>
        </div>
        <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
          <div><Label className="text-white/65">Founded year</Label><Input type="number" min={1900} max={2100} value={form.foundedYear} onChange={event => setForm({ ...form, foundedYear: event.target.value })} className={fieldClass} /></div>
          <div><Label className="text-white/65">Primary link</Label><Input maxLength={300} value={form.socials} onChange={event => setForm({ ...form, socials: event.target.value })} className={fieldClass} placeholder="discord.com/invite/…" /></div>
        </div>
        <div><Label className="text-white/65">Bio</Label><Textarea maxLength={600} value={form.bio} onChange={event => setForm({ ...form, bio: event.target.value })} className={cn(fieldClass, "min-h-20")} /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <AssetUploadField label="Logo" bucket="clan-assets" value={form.logoUrl} onChange={logoUrl => setForm(current => ({ ...current, logoUrl }))} hint="Square, up to 4 MB." />
          <AssetUploadField label="Banner" bucket="clan-assets" value={form.bannerUrl} onChange={bannerUrl => setForm(current => ({ ...current, bannerUrl }))} hint="Wide crop, up to 4 MB." aspect="wide" />
        </div>
        <div>
          <p className="text-xs text-white/70">Social links</p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {SOCIAL_KEYS.map(key => <div key={key}><Label className="text-white/65">{SOCIAL_LABELS[key]}</Label><Input maxLength={200} value={form.socialLinks[key]} onChange={event => setForm({ ...form, socialLinks: { ...form.socialLinks, [key]: event.target.value } })} className={fieldClass} placeholder="https://…" /></div>)}
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose} className="text-white/70">Cancel</Button>
          <Button type="submit" disabled={update.isPending} className="bg-brand-300 text-ink hover:bg-brand-200">{update.isPending ? "Saving…" : "Save changes"}</Button>
        </div>
      </form>
    </OverlayCard>
  );
}
