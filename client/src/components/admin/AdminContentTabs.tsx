import { useState } from "react";
import { Link } from "wouter";
import { toast } from "sonner";
import { Eye, EyeOff, Megaphone, Pin, Plus, Trash2 } from "lucide-react";
import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import { AdminSection, AdminTable, ConfirmDialog, Field, FormDialog, IdChip, SelectField, Toolbar, dangerButton, formatDateTime, ghostButton, inputClass, optionalId, textareaClass } from "./AdminPrimitives";
import { rowsOf, type AdminAnnouncementRow, type AdminMediaRow } from "./adminTypes";

// ---------------------------------------------------------------------------
// Media
// ---------------------------------------------------------------------------

export function AdminMediaTab() {
  const utils = trpc.useUtils();
  const [published, setPublished] = useState("");
  const [removeTarget, setRemoveTarget] = useState<{ id: number; label: string } | null>(null);
  const media = trpc.admin.media.list.useQuery({ published: published === "" ? undefined : published === "yes" });
  const setPublishedMutation = trpc.admin.media.setPublished.useMutation({ onSuccess: (_r, v) => { toast.success(v.published ? "Clip published" : "Clip hidden"); void utils.admin.media.list.invalidate(); void utils.media.invalidate(); }, onError: error => toast.error("Update failed", { description: error.message }) });
  const remove = trpc.admin.media.remove.useMutation({ onSuccess: () => { toast.success("Media removed"); setRemoveTarget(null); void utils.admin.media.list.invalidate(); void utils.media.invalidate(); }, onError: error => toast.error("Removal failed", { description: error.message }) });

  return (
    <AdminSection title="Media" description="Moderate uploaded clips. Hidden clips stay in the uploader's library but leave every public feed.">
      <Toolbar><Field label="Visibility" className="w-52"><SelectField value={published} onChange={setPublished} options={[{ value: "yes", label: "Published" }, { value: "no", label: "Hidden" }]} allLabel="All media" /></Field></Toolbar>
      <AdminTable columns={["Clip", "Kind", "Game", "Uploader", "Views", "Likes", "Visibility", "Uploaded", ""]} loading={media.isLoading} error={media.error?.message} empty={!media.data?.length} minWidth={1000}>
        {rowsOf<AdminMediaRow>(media.data).map(asset => (
          <tr key={asset.id}>
            <td><Link href={`/media/${asset.id}`} className="inline-flex items-center gap-3 text-white hover:text-lime-300"><span className="grid h-9 w-14 shrink-0 place-items-center overflow-hidden rounded-md bg-white/[0.06] text-[9px] text-white/40">{asset.thumbnailUrl ? <img src={asset.thumbnailUrl} alt="" className="h-full w-full object-cover" /> : "clip"}</span><span className="max-w-[260px] truncate">{asset.title}</span></Link> <IdChip>#{asset.id}</IdChip></td>
            <td className="capitalize">{asset.kind ?? "highlight"}</td>
            <td>{asset.game ?? "—"}</td>
            <td>{asset.uploader.name}{asset.uploader.handle && <span className="block font-mono text-[10px] text-white/35">{asset.uploader.handle}</span>}</td>
            <td className="font-mono">{Number(asset.views ?? 0).toLocaleString()}</td>
            <td className="font-mono">{Number(asset.likes ?? 0).toLocaleString()}</td>
            <td>{asset.published === false ? <StatusPill status="disconnected" label="Hidden" /> : <StatusPill status="ready" label="Published" />}</td>
            <td className="whitespace-nowrap">{formatDateTime(asset.createdAt)}</td>
            <td className="text-right"><div className="flex justify-end gap-2"><Button size="sm" variant="outline" disabled={setPublishedMutation.isPending} onClick={() => setPublishedMutation.mutate({ mediaId: asset.id, published: asset.published === false })} className={ghostButton}>{asset.published === false ? <><Eye className="mr-1.5 h-3.5 w-3.5" />Publish</> : <><EyeOff className="mr-1.5 h-3.5 w-3.5" />Hide</>}</Button><Button size="sm" variant="outline" onClick={() => setRemoveTarget({ id: asset.id, label: asset.title })} className={dangerButton}><Trash2 className="h-3.5 w-3.5" /></Button></div></td>
          </tr>
        ))}
      </AdminTable>
      <ConfirmDialog open={Boolean(removeTarget)} onOpenChange={open => !open && setRemoveTarget(null)} title="Remove this clip?" description={`“${removeTarget?.label ?? "This clip"}” and its likes will be deleted. The file in storage is not touched.`} confirmLabel="Remove clip" destructive pending={remove.isPending} onConfirm={() => removeTarget && remove.mutate({ mediaId: removeTarget.id })} />
    </AdminSection>
  );
}

// ---------------------------------------------------------------------------
// Announcements
// ---------------------------------------------------------------------------

type AnnouncementForm = { title: string; body: string; pinned: boolean; tournamentId: string };

export function AdminAnnouncementsTab() {
  const utils = trpc.useUtils();
  const announcements = trpc.admin.announcements.list.useQuery();
  const [form, setForm] = useState<AnnouncementForm | null>(null);
  const [removeTarget, setRemoveTarget] = useState<{ id: number; label: string } | null>(null);
  const create = trpc.admin.announcements.create.useMutation({
    onSuccess: result => { toast.success("Announcement published", { description: `${result.notified} recipient${result.notified === 1 ? "" : "s"} notified.` }); setForm(null); void utils.admin.announcements.list.invalidate(); void utils.notifications.invalidate(); },
    onError: error => toast.error("Publish failed", { description: error.message }),
  });
  const remove = trpc.admin.announcements.remove.useMutation({ onSuccess: () => { toast.success("Announcement removed"); setRemoveTarget(null); void utils.admin.announcements.list.invalidate(); }, onError: error => toast.error("Removal failed", { description: error.message }) });

  return (
    <AdminSection title="Announcements" description="Platform-wide announcements notify every account; tournament-scoped ones reach registered teams only." action={<Button size="sm" onClick={() => setForm({ title: "", body: "", pinned: false, tournamentId: "" })} className="bg-lime-300 text-black hover:bg-lime-200"><Plus className="mr-1.5 h-3.5 w-3.5" />New announcement</Button>}>
      <AdminTable columns={["Announcement", "Scope", "Author", "Pinned", "Published", ""]} loading={announcements.isLoading} error={announcements.error?.message} empty={!announcements.data?.length} minWidth={900}>
        {rowsOf<AdminAnnouncementRow>(announcements.data).map(item => (
          <tr key={item.id} className="align-top">
            <td className="whitespace-normal"><p className="text-white">{item.title}</p><p className="mt-1 max-w-[420px] text-xs leading-5 text-white/50">{item.body}</p></td>
            <td>{item.tournament ? <Link href={`/tournaments/${item.tournament.id}`} className="hover:text-lime-300">{item.tournament.name}</Link> : <span className="inline-flex items-center gap-1.5 text-lime-200"><Megaphone className="h-3.5 w-3.5" />Platform-wide</span>}</td>
            <td>{item.author.name}</td>
            <td>{item.pinned ? <Pin className="h-4 w-4 text-lime-300" /> : <span className="text-white/30">—</span>}</td>
            <td className="whitespace-nowrap">{formatDateTime(item.createdAt)}</td>
            <td className="text-right"><Button size="sm" variant="outline" onClick={() => setRemoveTarget({ id: item.id, label: item.title })} className={dangerButton}><Trash2 className="h-3.5 w-3.5" /></Button></td>
          </tr>
        ))}
      </AdminTable>

      <FormDialog open={Boolean(form)} onOpenChange={open => !open && setForm(null)} title="New announcement" description="Notifications are sent immediately on publish." submitLabel="Publish" pending={create.isPending} onSubmit={() => form && create.mutate({ title: form.title.trim(), body: form.body.trim(), pinned: form.pinned, tournamentId: optionalId(form.tournamentId) })}>
        <Field label="Title" className="sm:col-span-2"><Input required minLength={2} maxLength={140} value={form?.title ?? ""} onChange={event => setForm(prev => prev && { ...prev, title: event.target.value })} className={inputClass} /></Field>
        <Field label="Body" className="sm:col-span-2"><Textarea required minLength={2} maxLength={4000} value={form?.body ?? ""} onChange={event => setForm(prev => prev && { ...prev, body: event.target.value })} className={textareaClass} /></Field>
        <Field label="Tournament id" hint="Leave empty for a platform-wide announcement."><Input type="number" min={1} value={form?.tournamentId ?? ""} onChange={event => setForm(prev => prev && { ...prev, tournamentId: event.target.value })} className={inputClass} /></Field>
        <Field label="Pinned"><SelectField value={form?.pinned ? "yes" : "no"} onChange={next => setForm(prev => prev && { ...prev, pinned: next === "yes" })} options={[{ value: "no", label: "Not pinned" }, { value: "yes", label: "Pinned to top" }]} /></Field>
      </FormDialog>

      <ConfirmDialog open={Boolean(removeTarget)} onOpenChange={open => !open && setRemoveTarget(null)} title="Remove this announcement?" description={`“${removeTarget?.label ?? "This announcement"}” will be deleted. Notifications already sent are kept.`} confirmLabel="Remove" destructive pending={remove.isPending} onConfirm={() => removeTarget && remove.mutate({ announcementId: removeTarget.id })} />
    </AdminSection>
  );
}
