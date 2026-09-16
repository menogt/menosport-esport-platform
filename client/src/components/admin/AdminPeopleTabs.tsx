import { useState } from "react";
import { Link } from "wouter";
import { toast } from "sonner";
import { BadgeCheck, Trash2 } from "lucide-react";
import { USER_ROLES, type UserRole } from "@shared/arena";
import { GAMES } from "@shared/games";
import { useAuth } from "@/_core/hooks/useAuth";
import { ClanTagBadge } from "@/components/ClanTagBadge";
import { GameThumb } from "@/components/GameThumb";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { AdminSection, AdminTable, ConfirmDialog, Field, IdChip, SelectField, Toolbar, dangerButton, formatDateTime, ghostButton, inputClass } from "./AdminPrimitives";
import { rowsOf, type AdminClanRow, type AdminTeamRow } from "./adminTypes";

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

export function AdminUsersTab() {
  const utils = trpc.useUtils();
  const { user: me } = useAuth();
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [removeTarget, setRemoveTarget] = useState<{ id: number; label: string } | null>(null);
  const users = trpc.admin.users.list.useQuery({ search: search.trim() || undefined, role: (role || undefined) as UserRole | undefined, limit: 100 });
  const setUserRole = trpc.admin.users.setRole.useMutation({ onSuccess: () => { toast.success("Role updated"); void utils.admin.users.list.invalidate(); }, onError: error => toast.error("Role update failed", { description: error.message }) });
  const remove = trpc.admin.users.remove.useMutation({ onSuccess: () => { toast.success("User removed"); setRemoveTarget(null); void utils.admin.invalidate(); }, onError: error => toast.error("Removal failed", { description: error.message }) });

  return (
    <AdminSection title="Users" description="Search accounts, change platform roles, or remove an account that owns nothing.">
      <Toolbar>
        <Field label="Search" className="min-w-[220px] flex-1"><Input value={search} onChange={event => setSearch(event.target.value)} placeholder="Name or email" className={inputClass} /></Field>
        <Field label="Role" className="w-44"><SelectField value={role} onChange={setRole} options={USER_ROLES} allLabel="All roles" /></Field>
      </Toolbar>
      <AdminTable columns={["User", "Email", "Role", "Profile", "Joined", "Last sign-in", ""]} loading={users.isLoading} error={users.error?.message} empty={!users.data?.items.length} minWidth={900}>
        {users.data?.items.map(item => (
          <tr key={item.id}>
            <td><div className="flex items-center gap-3"><span className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-lg bg-white/[0.06] font-mono text-[10px] font-bold text-white/70">{item.avatarUrl ? <img src={item.avatarUrl} alt="" className="h-full w-full object-cover" /> : (item.name ?? item.handle ?? "?").slice(0, 2).toUpperCase()}</span><div><p className="text-white">{item.name ?? item.handle ?? `User #${item.id}`}</p><IdChip>#{item.id}</IdChip></div></div></td>
            <td>{item.email ?? "—"}</td>
            <td><SelectField value={item.role} onChange={next => setUserRole.mutate({ userId: item.id, role: next as UserRole })} options={USER_ROLES} className="h-8 w-36" /></td>
            <td>{item.handle ? <span className="font-mono text-xs">{item.handle}</span> : <span className="text-white/30">no profile</span>}{item.region ? <span className="ml-2 font-mono text-[10px] uppercase text-white/40">{item.region}</span> : null}</td>
            <td className="whitespace-nowrap">{formatDateTime(item.createdAt)}</td>
            <td className="whitespace-nowrap">{formatDateTime(item.lastSignedIn)}</td>
            <td className="text-right"><Button size="sm" variant="outline" disabled={item.id === me?.id} onClick={() => setRemoveTarget({ id: item.id, label: item.name ?? item.email ?? `#${item.id}` })} className={dangerButton}><Trash2 className="h-3.5 w-3.5" /></Button></td>
          </tr>
        ))}
      </AdminTable>
      {users.data?.nextCursor && <p className="text-xs text-white/40">Showing the first {users.data.items.length} accounts. Narrow the search to find older accounts.</p>}
      <ConfirmDialog open={Boolean(removeTarget)} onOpenChange={open => !open && setRemoveTarget(null)} title="Remove this account?" description={`${removeTarget?.label ?? "This user"} will be deleted permanently. Accounts that still own a team or clan are rejected by the server.`} confirmLabel="Remove user" destructive pending={remove.isPending} onConfirm={() => removeTarget && remove.mutate({ userId: removeTarget.id })} />
    </AdminSection>
  );
}

// ---------------------------------------------------------------------------
// Teams
// ---------------------------------------------------------------------------

export function AdminTeamsTab() {
  const utils = trpc.useUtils();
  const [search, setSearch] = useState("");
  const [game, setGame] = useState("");
  const [removeTarget, setRemoveTarget] = useState<{ id: number; label: string } | null>(null);
  const teams = trpc.admin.teams.list.useQuery({ search: search.trim() || undefined, game: game || undefined });
  const remove = trpc.admin.teams.remove.useMutation({ onSuccess: () => { toast.success("Team removed"); setRemoveTarget(null); void utils.admin.invalidate(); }, onError: error => toast.error("Removal failed", { description: error.message }) });

  return (
    <AdminSection title="Teams" description="Every roster on the platform with its owner.">
      <Toolbar>
        <Field label="Search" className="min-w-[220px] flex-1"><Input value={search} onChange={event => setSearch(event.target.value)} placeholder="Name or tag" className={inputClass} /></Field>
        <Field label="Game" className="w-52"><SelectField value={game} onChange={setGame} options={GAMES.map(item => ({ value: item.slug, label: item.name }))} allLabel="All games" /></Field>
      </Toolbar>
      <AdminTable columns={["Team", "Game", "Region", "Record", "Owner", "Created", ""]} loading={teams.isLoading} error={teams.error?.message} empty={!teams.data?.length} minWidth={860}>
        {rowsOf<AdminTeamRow>(teams.data).map(team => (
          <tr key={team.id}>
            <td><Link href={`/teams/${team.id}`} className="text-white hover:text-lime-300"><span className="font-mono text-xs text-white/50">{team.tag}</span> {team.name}</Link> <IdChip>#{team.id}</IdChip></td>
            <td><span className="inline-flex items-center gap-2"><GameThumb game={team.game} />{team.game}</span></td>
            <td>{team.region ?? "—"}</td>
            <td className="font-mono">{team.wins ?? 0}–{team.losses ?? 0}</td>
            <td>{team.owner.name}{team.owner.email && <span className="block text-[11px] text-white/35">{team.owner.email}</span>}</td>
            <td className="whitespace-nowrap">{formatDateTime(team.createdAt)}</td>
            <td className="text-right"><Button size="sm" variant="outline" onClick={() => setRemoveTarget({ id: team.id, label: team.name })} className={dangerButton}><Trash2 className="h-3.5 w-3.5" /></Button></td>
          </tr>
        ))}
      </AdminTable>
      <ConfirmDialog open={Boolean(removeTarget)} onOpenChange={open => !open && setRemoveTarget(null)} title="Remove this team?" description={`${removeTarget?.label ?? "This team"} and its memberships, invites, and registrations will be deleted.`} confirmLabel="Remove team" destructive pending={remove.isPending} onConfirm={() => removeTarget && remove.mutate({ teamId: removeTarget.id })} />
    </AdminSection>
  );
}

// ---------------------------------------------------------------------------
// Clans
// ---------------------------------------------------------------------------

export function AdminClansTab() {
  const utils = trpc.useUtils();
  const [search, setSearch] = useState("");
  const [verified, setVerified] = useState("");
  const [removeTarget, setRemoveTarget] = useState<{ id: number; label: string } | null>(null);
  const clans = trpc.admin.clans.list.useQuery({ search: search.trim() || undefined, verified: verified === "" ? undefined : verified === "yes" });
  const setVerifiedMutation = trpc.admin.clans.setVerified.useMutation({ onSuccess: (_r, v) => { toast.success(v.verified ? "Clan verified" : "Verification removed"); void utils.admin.clans.list.invalidate(); }, onError: error => toast.error("Update failed", { description: error.message }) });
  const remove = trpc.admin.clans.remove.useMutation({ onSuccess: () => { toast.success("Clan removed"); setRemoveTarget(null); void utils.admin.invalidate(); }, onError: error => toast.error("Removal failed", { description: error.message }) });

  return (
    <AdminSection title="Clans" description="Organisations, their owners, and the verified badge.">
      <Toolbar>
        <Field label="Search" className="min-w-[220px] flex-1"><Input value={search} onChange={event => setSearch(event.target.value)} placeholder="Name or tag" className={inputClass} /></Field>
        <Field label="Verified" className="w-44"><SelectField value={verified} onChange={setVerified} options={[{ value: "yes", label: "Verified only" }, { value: "no", label: "Unverified only" }]} allLabel="All clans" /></Field>
      </Toolbar>
      <AdminTable columns={["Clan", "Region", "Owner", "Verified", "Created", ""]} loading={clans.isLoading} error={clans.error?.message} empty={!clans.data?.length} minWidth={820}>
        {rowsOf<AdminClanRow>(clans.data).map(clan => (
          <tr key={clan.id}>
            <td><Link href={`/clans/${clan.id}`} className="inline-flex items-center gap-2 text-white hover:text-lime-300">{clan.name}<ClanTagBadge clan={{ tag: clan.tag, verified: Boolean(clan.verified) }} link={false} /></Link> <IdChip>#{clan.id}</IdChip></td>
            <td>{clan.region ?? "—"}</td>
            <td>{clan.owner.name}{clan.owner.email && <span className="block text-[11px] text-white/35">{clan.owner.email}</span>}</td>
            <td><Button size="sm" variant="outline" disabled={setVerifiedMutation.isPending} onClick={() => setVerifiedMutation.mutate({ clanId: clan.id, verified: !clan.verified })} className={clan.verified ? "border-lime-300/40 bg-lime-300/10 text-lime-200 hover:bg-lime-300/20" : ghostButton}><BadgeCheck className="mr-1.5 h-3.5 w-3.5" />{clan.verified ? "Verified" : "Verify"}</Button></td>
            <td className="whitespace-nowrap">{formatDateTime(clan.createdAt)}</td>
            <td className="text-right"><Button size="sm" variant="outline" onClick={() => setRemoveTarget({ id: clan.id, label: clan.name })} className={dangerButton}><Trash2 className="h-3.5 w-3.5" /></Button></td>
          </tr>
        ))}
      </AdminTable>
      <ConfirmDialog open={Boolean(removeTarget)} onOpenChange={open => !open && setRemoveTarget(null)} title="Remove this clan?" description={`${removeTarget?.label ?? "This clan"} will be deleted along with its memberships, invites, followers, and achievements.`} confirmLabel="Remove clan" destructive pending={remove.isPending} onConfirm={() => removeTarget && remove.mutate({ clanId: removeTarget.id })} />
    </AdminSection>
  );
}
