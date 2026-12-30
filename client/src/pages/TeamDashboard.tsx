import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "wouter";
import { toast } from "sonner";
import { ArrowLeft, Check, Crown, ExternalLink, Link2, Lock, LockOpen, Plus, Shield, Trash2, Unlink, UserPlus, Users, X } from "lucide-react";
import { TEAM_ROLES, type TeamRole } from "@shared/arena";
import DashboardLayout from "@/components/DashboardLayout";
import { GameSelect } from "@/components/GameSelect";
import { GameThumb } from "@/components/GameThumb";
import { ClanTagBadge } from "@/components/ClanTagBadge";
import { TeamAvatar } from "@/components/cards/TeamCard";
import { EmptyState, ErrorNotice, Panel, SkeletonBlock, Stat } from "@/components/site/Primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AssetUploadField, LineupLockBadge, OverlayCard, PersonAvatar, REGIONS, RoleBadge, SOCIAL_KEYS, SOCIAL_LABELS, SocialLinksRow, fieldClass, formatDate, selectClass, type SocialMap } from "@/components/orgs/OrgShared";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "../../../server/routers";
import { celebrate } from "@/fx/moments";
import { FX_COLORS } from "@/fx/motion";
import { fx } from "@/fx/particles";

/** Decorated invite rows spread a dynamic DB row, so the scalar columns are typed here. */
type TeamInvite = inferRouterOutputs<AppRouter>["teams"]["invites"]["mine"][number] & { id: number; teamId: number; role: string; message: string | null; createdAt: Date | string };

const emptyCreate = { name: "", tag: "", game: "Valorant", region: "SEA", description: "" };
const emptySocials: Required<SocialMap> = { twitter: "", instagram: "", youtube: "", tiktok: "", discord: "" };

const describeError = (title: string) => (error: { message: string }) => toast.error(title, { description: error.message });

export default function TeamDashboard() {
  const utils = trpc.useUtils();
  const mineQuery = trpc.teams.mine.useQuery();
  const incomingQuery = trpc.teams.invites.mine.useQuery();
  const incoming = (incomingQuery.data ?? []) as TeamInvite[];
  const myTeams = mineQuery.data ?? [];

  const [selectedId, setSelectedId] = useState<number | null>(null);
  useEffect(() => {
    if (myTeams.length && (selectedId === null || !myTeams.some(team => team.id === selectedId))) setSelectedId(myTeams[0]!.id);
  }, [myTeams, selectedId]);

  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState(emptyCreate);
  const createTeam = trpc.teams.create.useMutation({
    onSuccess: async created => {
      celebrate({ tone: "join", title: created.name, detail: "Your team is ready. Invite your players next." });
      setCreateForm(emptyCreate);
      setShowCreate(false);
      await utils.teams.mine.invalidate();
      if (created?.id) setSelectedId(created.id);
    },
    onError: describeError("Team creation failed"),
  });

  const respondIncoming = trpc.teams.invites.respond.useMutation({
    onSuccess: async (result, variables) => {
      if (variables.accept) celebrate({ tone: "join", title: `You joined ${result.team.name}`, detail: "The roster is on your dashboard." });
      else toast.message("Invite declined");
      await Promise.all([utils.teams.invites.mine.invalidate(), utils.teams.mine.invalidate()]);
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
              <p className="text-xs font-bold text-brand-300">Team operations / captain view</p>
              <h1 className="mt-3 text-4xl font-semibold">Build the roster that holds the line.</h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-white/70">Invite players, lock lineups, link your clan, and keep your tournament identity sharp across every bracket.</p>
            </div>
            <Button onClick={() => setShowCreate(true)} className="bg-brand-300 text-ink hover:bg-brand-200"><Plus className="mr-2 h-4 w-4" />Create team</Button>
          </header>

          {incoming.length ? (
            <Panel eyebrow="Incoming" title={`${incoming.length} team invite${incoming.length === 1 ? "" : "s"} waiting for you`} className="border-brand-300/20">
              <ul className="divide-y divide-white/[0.06]">
                {incoming.map(invite => (
                  <li key={invite.id} className="flex flex-wrap items-center gap-3 py-3">
                    {invite.team ? <TeamAvatar team={invite.team} size="sm" /> : null}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-white/85">{invite.team?.name ?? "A team"} <span className="text-xs text-white/65">[{invite.team?.tag}]</span> <ClanTagBadge clan={invite.clan} link={false} /></p>
                      <p className="mt-0.5 text-xs text-white/70">{invite.inviter.name} invited you as <RoleBadge role={invite.role} />{invite.message ? ` — “${invite.message}”` : ""}</p>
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

          {mineQuery.error ? <ErrorNotice message={mineQuery.error.message} /> : mineQuery.isLoading ? (
            <div className="grid gap-5 lg:grid-cols-[1fr_0.45fr]"><SkeletonBlock className="h-64" /><SkeletonBlock className="h-64" /></div>
          ) : myTeams.length ? (
            <>
              {myTeams.length > 1 && (
                <div className="flex flex-wrap gap-2">
                  {myTeams.map(team => (
                    <button key={team.id} type="button" onClick={() => setSelectedId(team.id)} className={cn("flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors", selectedId === team.id ? "border-brand-300 bg-brand-300 text-ink" : "border-white/10 bg-white/[0.03] text-white/65 hover:border-white/25 hover:text-white")}>
                      <span>{team.tag}</span><span className="hidden sm:inline">· {team.name}</span><span className="opacity-60">· {team.myRole}</span>
                    </button>
                  ))}
                </div>
              )}
              {selectedId && <TeamWorkspace key={selectedId} teamId={selectedId} />}
            </>
          ) : (
            <EmptyState icon={Users} title="No active roster yet." description="Create a team to unlock captain tools, lineup lock, clan linking, and tournament registration." action={<Button onClick={() => setShowCreate(true)} className="bg-brand-300 text-ink hover:bg-brand-200"><Plus className="mr-2 h-4 w-4" />Create your first team</Button>} />
          )}

          <OverlayCard open={showCreate} onClose={() => setShowCreate(false)} eyebrow="New team" title="Set the identity">
            <form className="space-y-4" onSubmit={event => { event.preventDefault(); createTeam.mutate({ ...createForm, description: createForm.description || undefined, region: createForm.region || undefined }); }}>
              <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
                <div><Label className="text-white/65">Team name</Label><Input required minLength={2} maxLength={60} value={createForm.name} onChange={event => setCreateForm({ ...createForm, name: event.target.value })} className={fieldClass} placeholder="Null Sector" /></div>
                <div><Label className="text-white/65">Tag</Label><Input required minLength={2} maxLength={8} value={createForm.tag} onChange={event => setCreateForm({ ...createForm, tag: event.target.value.toUpperCase() })} className={fieldClass} placeholder="NSEC" /></div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div><Label className="text-white/65">Primary game</Label><GameSelect required value={createForm.game} onChange={game => setCreateForm({ ...createForm, game })} /></div>
                <div><Label className="text-white/65">Region</Label><select value={createForm.region} onChange={event => setCreateForm({ ...createForm, region: event.target.value })} className={selectClass}>{REGIONS.map(code => <option key={code} value={code}>{code}</option>)}</select></div>
              </div>
              <div><Label className="text-white/65">Description</Label><Input maxLength={500} value={createForm.description} onChange={event => setCreateForm({ ...createForm, description: event.target.value })} className={fieldClass} placeholder="The line we hold." /></div>
              <div className="flex justify-end gap-2 pt-3">
                <Button type="button" variant="ghost" onClick={() => setShowCreate(false)} className="text-white/70">Cancel</Button>
                <Button disabled={createTeam.isPending} type="submit" className="bg-brand-300 text-ink hover:bg-brand-200">{createTeam.isPending ? "Creating…" : "Create team"}</Button>
              </div>
            </form>
          </OverlayCard>
        </div>
      </div>
    </DashboardLayout>
  );
}

// ---------------------------------------------------------------------------
// Per-team workspace
// ---------------------------------------------------------------------------

function TeamWorkspace({ teamId }: { teamId: number }) {
  const { user: me } = useAuth();
  const utils = trpc.useUtils();
  const teamQuery = trpc.teams.byId.useQuery({ teamId });
  const team = teamQuery.data;
  const viewer = team?.viewer;
  const canManage = Boolean(viewer?.canManage);
  const canLead = Boolean(viewer?.canLead);
  const pendingQuery = trpc.teams.invites.forTeam.useQuery({ teamId }, { enabled: canManage, retry: false });
  const myClansQuery = trpc.clans.mine.useQuery(undefined, { enabled: canManage });

  const refreshTeam = () => Promise.all([utils.teams.byId.invalidate({ teamId }), utils.teams.mine.invalidate(), utils.teams.list.invalidate()]);
  const refreshInvites = () => Promise.all([utils.teams.invites.forTeam.invalidate({ teamId }), utils.teams.byId.invalidate({ teamId })]);

  const [showInvite, setShowInvite] = useState(false);
  const [showBranding, setShowBranding] = useState(false);
  const [showClan, setShowClan] = useState(false);

  const lock = trpc.teams.lockLineup.useMutation({ onSuccess: async () => { toast.success("Lineup locked", { description: "Roster changes are frozen until you unlock it." }); await refreshTeam(); }, onError: describeError("Lineup lock failed") });
  const unlock = trpc.teams.unlockLineup.useMutation({ onSuccess: async () => { toast.success("Lineup unlocked"); await refreshTeam(); }, onError: describeError("Lineup unlock failed") });
  const removeMember = trpc.teams.removeMember.useMutation({ onSuccess: async () => { toast.success("Player removed from roster"); await refreshTeam(); }, onError: describeError("Could not remove player") });
  const leaveTeam = trpc.teams.removeMember.useMutation({ onSuccess: async () => { toast.success("You left the team"); await Promise.all([utils.teams.mine.invalidate(), utils.dashboard.player.invalidate()]); }, onError: describeError("Could not leave the team") });
  const transferCaptain = trpc.teams.transferCaptain.useMutation({ onSuccess: async () => { toast.success("Captaincy transferred"); await refreshTeam(); }, onError: describeError("Captain transfer failed") });
  const revokeInvite = trpc.teams.invites.revoke.useMutation({ onSuccess: async () => { toast.message("Invite revoked"); await refreshInvites(); }, onError: describeError("Could not revoke invite") });
  const unlinkClan = trpc.teams.unlinkClan.useMutation({ onSuccess: async () => { toast.success("Team left the clan"); await Promise.all([refreshTeam(), utils.clans.mine.invalidate()]); }, onError: describeError("Could not unlink clan") });

  if (teamQuery.error) return <ErrorNotice message={teamQuery.error.message} />;
  if (!team) return <div className="grid gap-5 lg:grid-cols-[1fr_0.45fr]"><SkeletonBlock className="h-64" /><SkeletonBlock className="h-64" /></div>;

  const roster = team.roster ?? [];
  const locked = Boolean(team.lineupLockedAt);
  const captain = roster.find(member => member.userId === team.captainId) ?? null;
  const pending = (pendingQuery.data ?? []) as TeamInvite[];

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[1fr_0.45fr]">
        <section className="relative overflow-hidden rounded-3xl bg-arena-panel p-7">
          {team.bannerUrl && <img src={team.bannerUrl} alt="" className="absolute inset-0 h-full w-full object-cover opacity-20" />}
          <div className="absolute -right-10 -top-20 h-64 w-64 rounded-full bg-brand-300/10 blur-3xl" />
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <TeamAvatar team={team} size="lg" className="bg-brand-300 text-ink" />
              <div>
                <p className="flex flex-wrap items-center gap-2 text-2xl font-semibold">{team.name} <ClanTagBadge clan={team.clan} /></p>
                <p className="mt-1 text-sm text-white/70">{team.tag} <span className="mx-1 text-white/20">/</span> {team.game} <span className="mx-1 text-white/20">/</span> {team.region ?? "Global"}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <LineupLockBadge lockedAt={team.lineupLockedAt} />
              <Badge className="border-brand-300/20 bg-brand-300/10 text-brand-200">{viewer?.role?.toUpperCase() ?? "MEMBER"}</Badge>
            </div>
          </div>
          <p className="relative mt-8 max-w-lg text-sm leading-6 text-white/65">{team.description || "Your roster has a clear signal. Add a sharp description so opponents know what they are stepping into."}</p>
          <SocialLinksRow socials={team.socials} className="relative mt-4" />
          <div className="relative mt-6 flex flex-wrap gap-2">
            <Badge className="border-white/10 bg-black/10 text-white/70"><GameThumb game={team.game} className="mr-1.5 h-4 w-6 text-xs" />{team.game}</Badge>
            <Badge className="border-white/10 bg-black/10 text-white/70"><Shield className="mr-1.5 h-3 w-3" />{team.region ?? "Global"} region</Badge>
            <Button asChild size="sm" variant="ghost" className="h-6 px-2 text-xs text-white/70 hover:text-white"><Link href={`/teams/${team.id}`}><ExternalLink className="mr-1 h-3 w-3" />Public profile</Link></Button>
          </div>
          {me && viewer?.isMember && !viewer.isOwner && (
            <div className="relative mt-6">
              <Button size="sm" variant="outline" disabled={leaveTeam.isPending || locked} onClick={() => { if (window.confirm(`Leave ${team.name}? You'll need a new invite to come back.`)) leaveTeam.mutate({ teamId, userId: me.id }); }} className="border-white/10 bg-transparent text-white/70 hover:bg-white/[0.06]">{leaveTeam.isPending ? "Leaving…" : "Leave team"}</Button>
              {locked && <p className="mt-2 text-xs text-white/65">The lineup is locked. Ask the captain to unlock it before you leave.</p>}
            </div>
          )}
          {canManage && (
            <div className="relative mt-6 flex flex-wrap gap-2">
              <Button size="sm" onClick={() => setShowBranding(true)} className="bg-white/10 text-white hover:bg-white/20">Edit branding</Button>
              {team.clan ? (
                <Button size="sm" variant="outline" disabled={unlinkClan.isPending} onClick={() => { if (window.confirm(`Remove ${team.name} from ${team.clan?.name}?`)) unlinkClan.mutate({ teamId }); }} className="border-white/10 bg-transparent text-white/70 hover:bg-white/[0.06]"><Unlink className="mr-1.5 h-3.5 w-3.5" />Leave clan</Button>
              ) : (
                <Button size="sm" variant="outline" onClick={() => setShowClan(true)} className="border-white/10 bg-transparent text-white/70 hover:bg-white/[0.06]"><Link2 className="mr-1.5 h-3.5 w-3.5" />Link clan</Button>
              )}
            </div>
          )}
        </section>

        <div className="grid gap-3">
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Record" value={`${team.stats.wins}–${team.stats.losses}`} hint={`${team.stats.winRate}% win rate`} />
            <Stat label="Roster" value={roster.length} hint={captain ? `Captain ${captain.handle ?? captain.name}` : "No captain set"} />
          </div>
          <Panel eyebrow="Lineup control" title={locked ? "Roster frozen" : "Roster open"}>
            <p className="text-sm leading-6 text-white/70">{locked ? `Locked ${formatDate(team.lineupLockedAt, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}. Invites and roster changes are blocked until unlocked.` : "Lock the lineup before a bracket starts so the roster cannot change mid-tournament."}</p>
            {canLead ? (
              <Button onClick={() => (locked ? unlock.mutate({ teamId }) : lock.mutate({ teamId }))} disabled={lock.isPending || unlock.isPending} variant="outline" className="mt-5 w-full border-white/10 bg-transparent text-white/70 hover:bg-white/[0.06]">
                {locked ? <LockOpen className="mr-2 h-4 w-4" /> : <Lock className="mr-2 h-4 w-4" />}{lock.isPending || unlock.isPending ? "Saving…" : locked ? "Unlock lineup" : "Lock lineup"}
              </Button>
            ) : <p className="mt-4 text-xs text-white/65">Only the owner or captain can lock the lineup.</p>}
          </Panel>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_0.7fr]">
        <Panel eyebrow="Active roster" title={`${roster.length} seat${roster.length === 1 ? "" : "s"} filled`} action={canManage ? <Button onClick={() => setShowInvite(true)} disabled={locked} variant="ghost" className="text-xs text-white/70 hover:bg-white/[0.05] hover:text-white"><UserPlus className="mr-2 h-3.5 w-3.5" />Invite player</Button> : null}>
          {roster.length ? (
            <ul className="divide-y divide-white/[0.06]">
              {roster.map(member => {
                const isCaptain = member.userId === team.captainId;
                const isOwner = member.userId === team.ownerId;
                return (
                  <li key={member.userId} className="flex flex-wrap items-center gap-3 py-3">
                    <PersonAvatar name={member.name} avatarUrl={member.avatarUrl} className={isCaptain ? "bg-brand-300 text-ink" : undefined} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-white/85">{member.name}{member.handle && <span className="ml-2 text-xs text-white/65">@{member.handle}</span>}</p>
                      <p className="mt-0.5 text-xs text-white/65">{isOwner ? "Owner, " : ""}joined {formatDate(member.joinedAt)}</p>
                    </div>
                    {isCaptain ? <Badge className="border-brand-300/20 bg-brand-300/10 text-brand-300"><Crown className="mr-1 h-3 w-3" />Captain</Badge> : <RoleBadge role={member.role} />}
                    {canLead && !isCaptain && (
                      <Button size="sm" variant="ghost" disabled={transferCaptain.isPending} onClick={() => { if (window.confirm(`Make ${member.name} the captain?`)) transferCaptain.mutate({ teamId, userId: member.userId }); }} className="h-7 px-2 text-xs text-white/70 hover:text-white"><Crown className="mr-1 h-3 w-3" />Make captain</Button>
                    )}
                    {canLead && !isOwner && (
                      <Button size="sm" variant="ghost" disabled={removeMember.isPending || locked} onClick={() => { if (window.confirm(`Remove ${member.name} from the roster?`)) removeMember.mutate({ teamId, userId: member.userId }); }} className="h-7 px-2 text-xs text-white/70 hover:text-red-200"><Trash2 className="h-3 w-3" /></Button>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : <EmptyState icon={Users} title="No players on the roster." className="py-8" />}
        </Panel>

        <div className="space-y-5">
          {canManage && (
            <Panel eyebrow="Pending invites" title={`${pending.length} outstanding`}>
              {pendingQuery.error ? <ErrorNotice message={pendingQuery.error.message} /> : pending.length ? (
                <ul className="divide-y divide-white/[0.06]">
                  {pending.map(invite => (
                    <li key={invite.id} className="flex items-center gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-white/85">{invite.invitee.name ?? invite.invitee.email ?? "Pending player"}{invite.invitee.handle && <span className="ml-2 text-xs text-white/65">@{invite.invitee.handle}</span>}</p>
                        <p className="mt-0.5 text-xs text-white/65">as <RoleBadge role={invite.role} />, sent {formatDate(invite.createdAt)} by {invite.inviter.name}</p>
                      </div>
                      <Button size="sm" variant="ghost" disabled={revokeInvite.isPending} onClick={() => revokeInvite.mutate({ inviteId: invite.id })} className="h-7 px-2 text-xs text-white/70 hover:text-red-200">Revoke</Button>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-white/70">No invites waiting. Invite a player by handle, email, or user id.</p>}
            </Panel>
          )}

          <Panel eyebrow="Clan affiliation" title={team.clan ? team.clan.name : "Independent"}>
            {team.clan ? (
              <div className="flex items-center gap-3">
                <ClanTagBadge clan={team.clan} className="text-xs" />
                <Link href={`/clans/${team.clan.id}`} className="text-link">View clan</Link>
              </div>
            ) : (
              <p className="text-sm leading-6 text-white/70">Link this team to a clan you manage, or request to join another organisation. Clan-only tournaments require an affiliation.</p>
            )}
          </Panel>
        </div>
      </div>

      {canManage && <InviteDialog teamId={teamId} open={showInvite} onClose={() => setShowInvite(false)} canLead={canLead} onDone={refreshInvites} />}
      {canManage && <BrandingDialog team={team} open={showBranding} onClose={() => setShowBranding(false)} onDone={refreshTeam} />}
      {canManage && <LinkClanDialog teamId={teamId} open={showClan} onClose={() => setShowClan(false)} clans={myClansQuery.data ?? []} onDone={async () => { await refreshTeam(); await utils.clans.mine.invalidate(); }} />}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Dialogs
// ---------------------------------------------------------------------------

function InviteDialog({ teamId, open, onClose, canLead, onDone }: { teamId: number; open: boolean; onClose: () => void; canLead: boolean; onDone: () => Promise<unknown> }) {
  const [kind, setKind] = useState<"handle" | "email" | "userId">("handle");
  const [target, setTarget] = useState("");
  const [role, setRole] = useState<TeamRole>("player");
  const [message, setMessage] = useState("");
  const invite = trpc.teams.invite.useMutation({
    onSuccess: async result => {
      fx.fromPress({ colors: [FX_COLORS.mint, FX_COLORS.text] });
      if (result.invitee.id) toast.success("Invite sent", { description: `${result.invitee.name ?? "The player"} has been notified on Meno Arena.` });
      else toast.success("Invite saved", { description: `${result.invitee.email} has no account yet, and we don't send emails. Tell them to sign up with that address and the invite will be waiting.`, duration: 12000 });
      setTarget(""); setMessage("");
      await onDone();
      onClose();
    },
    onError: describeError("Invite failed"),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = target.trim();
    if (!value) return;
    if (kind === "userId") {
      const userId = Number(value);
      if (!Number.isInteger(userId) || userId <= 0) { toast.error("Enter a numeric user id."); return; }
      invite.mutate({ teamId, userId, role, message: message || undefined });
    } else if (kind === "email") invite.mutate({ teamId, email: value, role, message: message || undefined });
    else invite.mutate({ teamId, handle: value.replace(/^@/, ""), role, message: message || undefined });
  };

  return (
    <OverlayCard open={open} onClose={onClose} eyebrow="Invite player" title="Add a seat to the roster">
      <form className="space-y-4" onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
          <div><Label className="text-white/65">Find by</Label><select value={kind} onChange={event => setKind(event.target.value as typeof kind)} className={selectClass}><option value="handle">Handle</option><option value="email">Email</option><option value="userId">User id</option></select></div>
          <div><Label className="text-white/65">{kind === "handle" ? "Player handle" : kind === "email" ? "Email address" : "User id"}</Label><Input required value={target} onChange={event => setTarget(event.target.value)} className={fieldClass} placeholder={kind === "handle" ? "CROSSFIRE" : kind === "email" ? "player@example.com" : "42"} type={kind === "email" ? "email" : "text"} /></div>
        </div>
        <div><Label className="text-white/65">Role</Label><select value={role} onChange={event => setRole(event.target.value as TeamRole)} className={selectClass}>{TEAM_ROLES.filter(option => option !== "captain" || canLead).map(option => <option key={option} value={option}>{option}</option>)}</select></div>
        <div><Label className="text-white/65">Message (optional)</Label><Textarea maxLength={300} value={message} onChange={event => setMessage(event.target.value)} className={cn(fieldClass, "min-h-20")} placeholder="We need an entry fragger for the next split." /></div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose} className="text-white/70">Cancel</Button>
          <Button type="submit" disabled={invite.isPending} className="bg-brand-300 text-ink hover:bg-brand-200">{invite.isPending ? "Sending…" : "Send invite"}</Button>
        </div>
      </form>
    </OverlayCard>
  );
}

type TeamForBranding = { id: number; name: string; tag: string; region: string | null; description: string | null; logoUrl: string | null; bannerUrl: string | null; socials: Record<string, string | undefined> };

function BrandingDialog({ team, open, onClose, onDone }: { team: TeamForBranding; open: boolean; onClose: () => void; onDone: () => Promise<unknown> }) {
  const initial = useMemo(() => ({
    name: team.name, tag: team.tag, region: team.region ?? "", description: team.description ?? "", logoUrl: team.logoUrl ?? "", bannerUrl: team.bannerUrl ?? "",
    socials: { ...emptySocials, ...Object.fromEntries(SOCIAL_KEYS.map(key => [key, team.socials?.[key] ?? ""])) } as Required<SocialMap>,
  }), [team]);
  const [form, setForm] = useState(initial);
  useEffect(() => { if (open) setForm(initial); }, [open, initial]);

  const update = trpc.teams.update.useMutation({
    onSuccess: async () => { toast.success("Branding saved"); await onDone(); onClose(); },
    onError: describeError("Update failed"),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    update.mutate({
      teamId: team.id,
      name: form.name !== initial.name ? form.name : undefined,
      tag: form.tag !== initial.tag ? form.tag : undefined,
      region: form.region !== initial.region ? form.region : undefined,
      description: form.description !== initial.description ? form.description : undefined,
      logoUrl: form.logoUrl !== initial.logoUrl ? form.logoUrl : undefined,
      bannerUrl: form.bannerUrl !== initial.bannerUrl ? form.bannerUrl : undefined,
      socials: SOCIAL_KEYS.some(key => form.socials[key] !== initial.socials[key]) ? form.socials : undefined,
    });
  };

  return (
    <OverlayCard open={open} onClose={onClose} eyebrow="Branding" title="Team identity" wide>
      <form className="space-y-4" onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-[1fr_120px_140px]">
          <div><Label className="text-white/65">Team name</Label><Input required minLength={2} maxLength={60} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} className={fieldClass} /></div>
          <div><Label className="text-white/65">Tag</Label><Input required minLength={2} maxLength={8} value={form.tag} onChange={event => setForm({ ...form, tag: event.target.value.toUpperCase() })} className={fieldClass} /></div>
          <div><Label className="text-white/65">Region</Label><select value={form.region} onChange={event => setForm({ ...form, region: event.target.value })} className={selectClass}><option value="">Global</option>{REGIONS.map(code => <option key={code} value={code}>{code}</option>)}</select></div>
        </div>
        <div><Label className="text-white/65">Description</Label><Textarea maxLength={500} value={form.description} onChange={event => setForm({ ...form, description: event.target.value })} className={cn(fieldClass, "min-h-20")} /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <AssetUploadField label="Logo" bucket="team-assets" value={form.logoUrl} onChange={logoUrl => setForm(current => ({ ...current, logoUrl }))} hint="Square, up to 3 MB." />
          <AssetUploadField label="Banner" bucket="team-assets" value={form.bannerUrl} onChange={bannerUrl => setForm(current => ({ ...current, bannerUrl }))} hint="Wide crop, up to 3 MB." aspect="wide" />
        </div>
        <div>
          <p className="text-xs text-white/70">Socials</p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {SOCIAL_KEYS.map(key => <div key={key}><Label className="text-white/65">{SOCIAL_LABELS[key]}</Label><Input maxLength={200} value={form.socials[key]} onChange={event => setForm({ ...form, socials: { ...form.socials, [key]: event.target.value } })} className={fieldClass} placeholder="https://…" /></div>)}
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

function LinkClanDialog({ teamId, open, onClose, clans, onDone }: { teamId: number; open: boolean; onClose: () => void; clans: Array<{ id: number; name: string; tag: string; myRole: string }>; onDone: () => Promise<unknown> }) {
  const utils = trpc.useUtils();
  const [choice, setChoice] = useState<string>("");
  const [lookup, setLookup] = useState("");
  const [resolving, setResolving] = useState(false);
  const link = trpc.teams.linkClan.useMutation({
    onSuccess: async result => {
      if (result.linked) celebrate({ tone: "join", title: `Linked to ${result.clan.name}`, detail: "The team now carries the clan tag." });
      else { fx.fromPress({ colors: [FX_COLORS.mint, FX_COLORS.text] }); toast.success(`Request sent to ${result.clan.name}`, { description: "The clan's managers will approve or decline the request." }); }
      await onDone();
      onClose();
    },
    onError: describeError("Clan link failed"),
  });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    let clanId = choice ? Number(choice) : NaN;
    const raw = lookup.trim();
    if (!choice && raw) {
      if (/^\d+$/.test(raw)) clanId = Number(raw);
      else {
        setResolving(true);
        try {
          const clan = await utils.clans.byId.fetch({ tag: raw.toUpperCase().slice(0, 8) });
          clanId = clan.id;
        } catch (caught) {
          toast.error("Clan not found", { description: caught instanceof Error ? caught.message : "Check the tag and try again." });
          setResolving(false);
          return;
        }
        setResolving(false);
      }
    }
    if (!Number.isInteger(clanId) || clanId <= 0) { toast.error("Pick one of your clans or enter a clan tag or id."); return; }
    link.mutate({ teamId, clanId });
  };

  return (
    <OverlayCard open={open} onClose={onClose} eyebrow="Clan affiliation" title="Link this team to a clan">
      <form className="space-y-4" onSubmit={submit}>
        {clans.length ? (
          <div><Label className="text-white/65">Your clans</Label><select value={choice} onChange={event => setChoice(event.target.value)} className={selectClass}><option value="">Choose a clan you belong to…</option>{clans.map(clan => <option key={clan.id} value={clan.id}>{clan.name} [{clan.tag}], {clan.myRole}</option>)}</select></div>
        ) : <p className="text-sm text-white/70">You are not part of any clan yet. Enter a clan tag or id below to request to join one, or <Link href="/dashboard/clan" className="text-brand-300 hover:underline">create your own</Link>.</p>}
        <div><Label className="text-white/65">Or a clan tag / id</Label><Input value={lookup} onChange={event => { setLookup(event.target.value); if (event.target.value) setChoice(""); }} className={fieldClass} placeholder="AST or 12" /></div>
        <p className="text-xs leading-5 text-white/65">Linking to a clan you manage is immediate. Otherwise a join request is sent to that clan's managers.</p>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose} className="text-white/70">Cancel</Button>
          <Button type="submit" disabled={link.isPending || resolving} className="bg-brand-300 text-ink hover:bg-brand-200">{link.isPending || resolving ? "Linking…" : "Link clan"}</Button>
        </div>
      </form>
    </OverlayCard>
  );
}
