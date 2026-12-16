import { useState } from "react";
import { toast } from "sonner";
import { Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { PAYMENT_STATUSES, PRODUCT_CATEGORIES, SPONSOR_PLACEMENTS, SPONSOR_TIERS, formatCents, type PaymentStatus } from "@shared/arena";
import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import { AdminSection, AdminTable, ConfirmDialog, Field, FormDialog, IdChip, SelectField, Toolbar, dangerButton, formatDateTime, ghostButton, inputClass, optionalId, optionalText, textareaClass, toLocalInput, useClanOptions, useTournamentOptions } from "./AdminPrimitives";

const TONES = ["lime", "steel", "amber"] as const;

// ---------------------------------------------------------------------------
// Payments
// ---------------------------------------------------------------------------

export function AdminPaymentsTab() {
  const utils = trpc.useUtils();
  const [status, setStatus] = useState("");
  const [kind, setKind] = useState("");
  const [refundTarget, setRefundTarget] = useState<{ id: number; label: string } | null>(null);
  const payments = trpc.admin.payments.list.useQuery({ status: (status || undefined) as PaymentStatus | undefined, kind: (kind || undefined) as "order" | "entry_fee" | undefined });
  const refund = trpc.admin.payments.refund.useMutation({ onSuccess: () => { toast.success("Payment refunded (sandbox)"); setRefundTarget(null); void utils.admin.invalidate(); }, onError: error => toast.error("Refund failed", { description: error.message }) });

  return (
    <AdminSection title="Payments" description="Entry fees and store orders settled through the sandbox provider. Only succeeded payments can be refunded.">
      <Toolbar>
        <Field label="Status" className="w-48"><SelectField value={status} onChange={setStatus} options={PAYMENT_STATUSES} allLabel="All statuses" /></Field>
        <Field label="Kind" className="w-48"><SelectField value={kind} onChange={setKind} options={[{ value: "entry_fee", label: "Entry fee" }, { value: "order", label: "Store order" }]} allLabel="All kinds" /></Field>
      </Toolbar>
      <AdminTable columns={["Payment", "User", "Kind", "Context", "Amount", "Status", "Reference", "Created", ""]} loading={payments.isLoading} error={payments.error?.message} empty={!payments.data?.length} minWidth={1080}>
        {(payments.data ?? []).map(payment => (
          <tr key={payment.id}>
            <td><IdChip>#{payment.id}</IdChip></td>
            <td>{payment.user.name}{payment.user.email && <span className="block text-[11px] text-white/35">{payment.user.email}</span>}</td>
            <td>{payment.kind === "order" ? "Store order" : "Entry fee"}</td>
            <td>{payment.kind === "order" ? payment.orderRef ?? "—" : <>{payment.tournament?.name ?? "—"}{payment.team && <span className="block text-[11px] text-white/35">{payment.team.tag} {payment.team.name}</span>}</>}</td>
            <td className="font-mono text-white">{formatCents(Number(payment.amountCents ?? 0), payment.currency ?? "USD")}</td>
            <td><StatusPill status={payment.status} /></td>
            <td className="font-mono text-xs">{payment.reference ?? "—"}</td>
            <td className="whitespace-nowrap">{formatDateTime(payment.createdAt)}</td>
            <td className="text-right">{payment.status === "succeeded" && <Button size="sm" variant="outline" onClick={() => setRefundTarget({ id: payment.id, label: `${formatCents(Number(payment.amountCents ?? 0), payment.currency ?? "USD")} from ${payment.user.name}` })} className={dangerButton}><RotateCcw className="mr-1.5 h-3.5 w-3.5" />Refund</Button>}</td>
          </tr>
        ))}
      </AdminTable>
      <ConfirmDialog open={Boolean(refundTarget)} onOpenChange={open => !open && setRefundTarget(null)} title="Refund this payment?" description={`${refundTarget?.label ?? "This payment"} will be marked refunded (and its order, if any). The sandbox provider is not contacted.`} confirmLabel="Refund" destructive pending={refund.isPending} onConfirm={() => refundTarget && refund.mutate({ paymentId: refundTarget.id })} />
    </AdminSection>
  );
}

// ---------------------------------------------------------------------------
// Sponsors and campaigns
// ---------------------------------------------------------------------------

type SponsorForm = { id?: number; name: string; mark: string; logoUrl: string; websiteUrl: string; tier: string; tone: string; clanId: string; active: boolean };
type CampaignForm = { id?: number; sponsorId: number; sponsorName: string; tournamentId: string; clanId: string; placement: string; headline: string; body: string; ctaLabel: string; ctaUrl: string; startsAt: string; endsAt: string; active: boolean };

const emptySponsor = (): SponsorForm => ({ name: "", mark: "", logoUrl: "", websiteUrl: "", tier: "partner", tone: "lime", clanId: "", active: true });

export function AdminSponsorsTab() {
  const utils = trpc.useUtils();
  const sponsors = trpc.admin.sponsors.list.useQuery();
  const { options: clanOptions } = useClanOptions();
  const { options: tournamentOptions } = useTournamentOptions();
  const [sponsorForm, setSponsorForm] = useState<SponsorForm | null>(null);
  const [campaignForm, setCampaignForm] = useState<CampaignForm | null>(null);
  const [removeSponsor, setRemoveSponsor] = useState<{ id: number; label: string } | null>(null);
  const [removeCampaign, setRemoveCampaign] = useState<{ id: number; label: string } | null>(null);
  const invalidate = () => void utils.admin.sponsors.list.invalidate();
  const upsertSponsor = trpc.admin.sponsors.upsert.useMutation({ onSuccess: () => { toast.success("Sponsor saved"); setSponsorForm(null); invalidate(); }, onError: error => toast.error("Save failed", { description: error.message }) });
  const removeSponsorMutation = trpc.admin.sponsors.remove.useMutation({ onSuccess: () => { toast.success("Sponsor removed"); setRemoveSponsor(null); invalidate(); }, onError: error => toast.error("Removal failed", { description: error.message }) });
  const upsertCampaign = trpc.admin.campaigns.upsert.useMutation({ onSuccess: () => { toast.success("Campaign saved"); setCampaignForm(null); invalidate(); }, onError: error => toast.error("Save failed", { description: error.message }) });
  const removeCampaignMutation = trpc.admin.campaigns.remove.useMutation({ onSuccess: () => { toast.success("Campaign removed"); setRemoveCampaign(null); invalidate(); }, onError: error => toast.error("Removal failed", { description: error.message }) });

  const newCampaign = (sponsor: { id: number; name: string }): CampaignForm => ({ sponsorId: sponsor.id, sponsorName: sponsor.name, tournamentId: "", clanId: "", placement: "landing", headline: "", body: "", ctaLabel: "", ctaUrl: "", startsAt: "", endsAt: "", active: true });

  return (
    <AdminSection title="Sponsors and campaigns" description="Sponsors carry a tier and a display tone; campaigns place their message on the landing page, a tournament, a bracket, or a clan." action={<Button size="sm" onClick={() => setSponsorForm(emptySponsor())} className="bg-lime-300 text-black hover:bg-lime-200"><Plus className="mr-1.5 h-3.5 w-3.5" />New sponsor</Button>}>
      <AdminTable columns={["Sponsor", "Tier", "Tone", "Website", "Clan", "Active", "Campaigns", ""]} loading={sponsors.isLoading} error={sponsors.error?.message} empty={!sponsors.data?.length} minWidth={1000}>
        {(sponsors.data ?? []).map(sponsor => (
          <tr key={sponsor.id} className="align-top">
            <td><span className="mr-2 inline-grid h-8 w-8 place-items-center overflow-hidden rounded-lg bg-white/[0.06] font-mono text-[10px] font-bold text-white">{sponsor.logoUrl ? <img src={sponsor.logoUrl} alt="" className="h-full w-full object-cover" /> : sponsor.mark}</span><span className="text-white">{sponsor.name}</span> <IdChip>#{sponsor.id}</IdChip></td>
            <td className="capitalize">{sponsor.tier}</td>
            <td className="capitalize">{sponsor.tone ?? "lime"}</td>
            <td>{sponsor.websiteUrl ? <a href={sponsor.websiteUrl} target="_blank" rel="noreferrer" className="text-lime-300 hover:underline">Site</a> : "—"}</td>
            <td>{sponsor.clan ? `${sponsor.clan.tag} ${sponsor.clan.name}` : "Platform"}</td>
            <td>{sponsor.active ? <StatusPill status="ready" label="Active" /> : <StatusPill status="disconnected" label="Inactive" />}</td>
            <td className="whitespace-normal">
              <ul className="space-y-1.5">
                {sponsor.campaigns.map(campaign => (
                  <li key={campaign.id} className="flex items-center gap-2 text-xs">
                    <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 font-mono text-[9px] uppercase text-white/50">{campaign.placement}</span>
                    <span className={campaign.active ? "text-white/80" : "text-white/35 line-through"}>{campaign.headline}</span>
                    <button type="button" aria-label="Edit campaign" onClick={() => setCampaignForm({ id: campaign.id, sponsorId: sponsor.id, sponsorName: sponsor.name, tournamentId: campaign.tournamentId ? String(campaign.tournamentId) : "", clanId: campaign.clanId ? String(campaign.clanId) : "", placement: campaign.placement, headline: campaign.headline ?? "", body: campaign.body ?? "", ctaLabel: campaign.ctaLabel ?? "", ctaUrl: campaign.ctaUrl ?? "", startsAt: toLocalInput(campaign.startsAt), endsAt: toLocalInput(campaign.endsAt), active: campaign.active !== false })} className="text-white/40 hover:text-white"><Pencil className="h-3 w-3" /></button>
                    <button type="button" aria-label="Remove campaign" onClick={() => setRemoveCampaign({ id: campaign.id, label: campaign.headline })} className="text-white/40 hover:text-red-300"><Trash2 className="h-3 w-3" /></button>
                  </li>
                ))}
                <li><button type="button" onClick={() => setCampaignForm(newCampaign(sponsor))} className="text-xs text-lime-300 hover:underline">+ Add campaign</button></li>
              </ul>
            </td>
            <td className="text-right"><div className="flex justify-end gap-2"><Button size="sm" variant="outline" onClick={() => setSponsorForm({ id: sponsor.id, name: sponsor.name, mark: sponsor.mark, logoUrl: sponsor.logoUrl ?? "", websiteUrl: sponsor.websiteUrl ?? "", tier: sponsor.tier, tone: sponsor.tone ?? "lime", clanId: sponsor.clanId ? String(sponsor.clanId) : "", active: sponsor.active !== false })} className={ghostButton}><Pencil className="h-3.5 w-3.5" /></Button><Button size="sm" variant="outline" onClick={() => setRemoveSponsor({ id: sponsor.id, label: sponsor.name })} className={dangerButton}><Trash2 className="h-3.5 w-3.5" /></Button></div></td>
          </tr>
        ))}
      </AdminTable>

      <FormDialog open={Boolean(sponsorForm)} onOpenChange={open => !open && setSponsorForm(null)} title={sponsorForm?.id ? "Edit sponsor" : "New sponsor"} submitLabel={sponsorForm?.id ? "Save sponsor" : "Create sponsor"} pending={upsertSponsor.isPending} onSubmit={() => sponsorForm && upsertSponsor.mutate({
        id: sponsorForm.id, name: sponsorForm.name.trim(), mark: sponsorForm.mark.trim(), logoUrl: optionalText(sponsorForm.logoUrl), websiteUrl: optionalText(sponsorForm.websiteUrl),
        tier: sponsorForm.tier as (typeof SPONSOR_TIERS)[number], tone: sponsorForm.tone as (typeof TONES)[number], clanId: optionalId(sponsorForm.clanId), active: sponsorForm.active,
      })}>
        <Field label="Name"><Input required minLength={2} maxLength={80} value={sponsorForm?.name ?? ""} onChange={event => setSponsorForm(prev => prev && { ...prev, name: event.target.value })} className={inputClass} /></Field>
        <Field label="Mark" hint="1–4 characters shown when there is no logo."><Input required minLength={1} maxLength={4} value={sponsorForm?.mark ?? ""} onChange={event => setSponsorForm(prev => prev && { ...prev, mark: event.target.value.toUpperCase() })} className={inputClass} /></Field>
        <Field label="Tier"><SelectField value={sponsorForm?.tier ?? "partner"} onChange={next => setSponsorForm(prev => prev && { ...prev, tier: next })} options={SPONSOR_TIERS} /></Field>
        <Field label="Tone"><SelectField value={sponsorForm?.tone ?? "lime"} onChange={next => setSponsorForm(prev => prev && { ...prev, tone: next })} options={TONES} /></Field>
        <Field label="Logo URL"><Input type="url" value={sponsorForm?.logoUrl ?? ""} onChange={event => setSponsorForm(prev => prev && { ...prev, logoUrl: event.target.value })} className={inputClass} /></Field>
        <Field label="Website URL"><Input type="url" value={sponsorForm?.websiteUrl ?? ""} onChange={event => setSponsorForm(prev => prev && { ...prev, websiteUrl: event.target.value })} className={inputClass} /></Field>
        <Field label="Clan" hint="Leave as platform for a site-wide sponsor."><SelectField value={sponsorForm?.clanId ?? ""} onChange={next => setSponsorForm(prev => prev && { ...prev, clanId: next })} options={clanOptions} allLabel="Platform sponsor" /></Field>
        <Field label="Active"><SelectField value={sponsorForm?.active ? "yes" : "no"} onChange={next => setSponsorForm(prev => prev && { ...prev, active: next === "yes" })} options={[{ value: "yes", label: "Active" }, { value: "no", label: "Inactive" }]} /></Field>
      </FormDialog>

      <FormDialog wide open={Boolean(campaignForm)} onOpenChange={open => !open && setCampaignForm(null)} title={campaignForm?.id ? "Edit campaign" : "New campaign"} description={campaignForm ? `Sponsor: ${campaignForm.sponsorName}` : undefined} submitLabel={campaignForm?.id ? "Save campaign" : "Create campaign"} pending={upsertCampaign.isPending} onSubmit={() => campaignForm && upsertCampaign.mutate({
        id: campaignForm.id, sponsorId: campaignForm.sponsorId, tournamentId: optionalId(campaignForm.tournamentId), clanId: optionalId(campaignForm.clanId), placement: campaignForm.placement as (typeof SPONSOR_PLACEMENTS)[number],
        headline: campaignForm.headline.trim(), body: optionalText(campaignForm.body), ctaLabel: optionalText(campaignForm.ctaLabel), ctaUrl: optionalText(campaignForm.ctaUrl),
        startsAt: campaignForm.startsAt ? new Date(campaignForm.startsAt) : null, endsAt: campaignForm.endsAt ? new Date(campaignForm.endsAt) : null, active: campaignForm.active,
      })}>
        <Field label="Headline" className="sm:col-span-2"><Input required minLength={2} maxLength={140} value={campaignForm?.headline ?? ""} onChange={event => setCampaignForm(prev => prev && { ...prev, headline: event.target.value })} className={inputClass} /></Field>
        <Field label="Placement"><SelectField value={campaignForm?.placement ?? "landing"} onChange={next => setCampaignForm(prev => prev && { ...prev, placement: next })} options={SPONSOR_PLACEMENTS} /></Field>
        <Field label="Active"><SelectField value={campaignForm?.active ? "yes" : "no"} onChange={next => setCampaignForm(prev => prev && { ...prev, active: next === "yes" })} options={[{ value: "yes", label: "Active" }, { value: "no", label: "Inactive" }]} /></Field>
        <Field label="Tournament" hint="Used for tournament and bracket placements."><SelectField value={campaignForm?.tournamentId ?? ""} onChange={next => setCampaignForm(prev => prev && { ...prev, tournamentId: next })} options={tournamentOptions} allLabel="No specific tournament" /></Field>
        <Field label="Clan" hint="Used for clan placements."><SelectField value={campaignForm?.clanId ?? ""} onChange={next => setCampaignForm(prev => prev && { ...prev, clanId: next })} options={clanOptions} allLabel="No specific clan" /></Field>
        <Field label="Body" className="sm:col-span-2"><Textarea maxLength={600} value={campaignForm?.body ?? ""} onChange={event => setCampaignForm(prev => prev && { ...prev, body: event.target.value })} className={textareaClass} /></Field>
        <Field label="CTA label"><Input maxLength={60} value={campaignForm?.ctaLabel ?? ""} onChange={event => setCampaignForm(prev => prev && { ...prev, ctaLabel: event.target.value })} className={inputClass} /></Field>
        <Field label="CTA URL"><Input type="url" value={campaignForm?.ctaUrl ?? ""} onChange={event => setCampaignForm(prev => prev && { ...prev, ctaUrl: event.target.value })} className={inputClass} /></Field>
        <Field label="Starts at"><Input type="datetime-local" value={campaignForm?.startsAt ?? ""} onChange={event => setCampaignForm(prev => prev && { ...prev, startsAt: event.target.value })} className={inputClass} /></Field>
        <Field label="Ends at"><Input type="datetime-local" value={campaignForm?.endsAt ?? ""} onChange={event => setCampaignForm(prev => prev && { ...prev, endsAt: event.target.value })} className={inputClass} /></Field>
      </FormDialog>

      <ConfirmDialog open={Boolean(removeSponsor)} onOpenChange={open => !open && setRemoveSponsor(null)} title="Remove this sponsor?" description={`${removeSponsor?.label ?? "This sponsor"} and all of its campaigns will be deleted.`} confirmLabel="Remove sponsor" destructive pending={removeSponsorMutation.isPending} onConfirm={() => removeSponsor && removeSponsorMutation.mutate({ sponsorId: removeSponsor.id })} />
      <ConfirmDialog open={Boolean(removeCampaign)} onOpenChange={open => !open && setRemoveCampaign(null)} title="Remove this campaign?" description={`“${removeCampaign?.label ?? "This campaign"}” will stop showing everywhere immediately.`} confirmLabel="Remove campaign" destructive pending={removeCampaignMutation.isPending} onConfirm={() => removeCampaign && removeCampaignMutation.mutate({ campaignId: removeCampaign.id })} />
    </AdminSection>
  );
}

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------

type ProductForm = { id?: number; sku: string; name: string; description: string; category: string; price: string; currency: string; imageUrl: string; inventoryLabel: string; badge: string; color: string; orgLabel: string; clanId: string; active: boolean };
const emptyProduct = (): ProductForm => ({ sku: "", name: "", description: "", category: "jersey", price: "", currency: "USD", imageUrl: "", inventoryLabel: "", badge: "", color: "", orgLabel: "", clanId: "", active: true });

export function AdminProductsTab() {
  const utils = trpc.useUtils();
  const products = trpc.admin.products.list.useQuery();
  const { options: clanOptions } = useClanOptions();
  const [form, setForm] = useState<ProductForm | null>(null);
  const [removeTarget, setRemoveTarget] = useState<{ id: number; label: string } | null>(null);
  const upsert = trpc.admin.products.upsert.useMutation({ onSuccess: () => { toast.success("Product saved"); setForm(null); void utils.admin.products.list.invalidate(); }, onError: error => toast.error("Save failed", { description: error.message }) });
  const remove = trpc.admin.products.remove.useMutation({ onSuccess: () => { toast.success("Product removed"); setRemoveTarget(null); void utils.admin.products.list.invalidate(); }, onError: error => toast.error("Removal failed", { description: error.message }) });

  return (
    <AdminSection title="Store products" description="Catalogue items sold through the sandbox checkout. Products with orders should be deactivated rather than removed." action={<Button size="sm" onClick={() => setForm(emptyProduct())} className="bg-lime-300 text-black hover:bg-lime-200"><Plus className="mr-1.5 h-3.5 w-3.5" />New product</Button>}>
      <AdminTable columns={["Product", "SKU", "Category", "Price", "Inventory", "Clan", "Active", "Created", ""]} loading={products.isLoading} error={products.error?.message} empty={!products.data?.length} minWidth={1000}>
        {(products.data ?? []).map(product => (
          <tr key={product.id}>
            <td><span className="mr-2 inline-grid h-8 w-8 place-items-center overflow-hidden rounded-lg bg-white/[0.06] text-[10px] text-white/50">{product.imageUrl ? <img src={product.imageUrl} alt="" className="h-full w-full object-cover" /> : "—"}</span><span className="text-white">{product.name}</span>{product.badge && <span className="ml-2 rounded-md bg-lime-300/10 px-1.5 py-0.5 font-mono text-[9px] uppercase text-lime-200">{product.badge}</span>}</td>
            <td className="font-mono text-xs">{product.sku}</td>
            <td className="capitalize">{product.category}</td>
            <td className="font-mono text-white">{formatCents(Number(product.priceCents ?? 0), product.currency ?? "USD")}</td>
            <td>{product.inventoryLabel ?? "—"}</td>
            <td>{product.clan ? `${product.clan.tag} ${product.clan.name}` : product.orgLabel ?? "Platform"}</td>
            <td>{product.active === false ? <StatusPill status="disconnected" label="Inactive" /> : <StatusPill status="ready" label="Active" />}</td>
            <td className="whitespace-nowrap">{formatDateTime(product.createdAt)}</td>
            <td className="text-right"><div className="flex justify-end gap-2"><Button size="sm" variant="outline" onClick={() => setForm({ id: product.id, sku: product.sku, name: product.name, description: product.description ?? "", category: product.category, price: (Number(product.priceCents ?? 0) / 100).toFixed(2), currency: product.currency ?? "USD", imageUrl: product.imageUrl ?? "", inventoryLabel: product.inventoryLabel ?? "", badge: product.badge ?? "", color: product.color ?? "", orgLabel: product.orgLabel ?? "", clanId: product.clanId ? String(product.clanId) : "", active: product.active !== false })} className={ghostButton}><Pencil className="h-3.5 w-3.5" /></Button><Button size="sm" variant="outline" onClick={() => setRemoveTarget({ id: product.id, label: product.name })} className={dangerButton}><Trash2 className="h-3.5 w-3.5" /></Button></div></td>
          </tr>
        ))}
      </AdminTable>

      <FormDialog wide open={Boolean(form)} onOpenChange={open => !open && setForm(null)} title={form?.id ? "Edit product" : "New product"} submitLabel={form?.id ? "Save product" : "Create product"} pending={upsert.isPending} onSubmit={() => {
        if (!form) return;
        const priceCents = Math.round(Number(form.price) * 100);
        if (!Number.isFinite(priceCents) || priceCents < 0) { toast.error("Enter a valid price."); return; }
        upsert.mutate({
          id: form.id, sku: form.sku.trim(), name: form.name.trim(), description: optionalText(form.description), category: form.category as (typeof PRODUCT_CATEGORIES)[number], priceCents, currency: form.currency.trim().toUpperCase() || undefined,
          imageUrl: optionalText(form.imageUrl), inventoryLabel: optionalText(form.inventoryLabel), badge: optionalText(form.badge), color: optionalText(form.color), orgLabel: optionalText(form.orgLabel), clanId: optionalId(form.clanId), active: form.active,
        });
      }}>
        <Field label="Name"><Input required minLength={2} maxLength={120} value={form?.name ?? ""} onChange={event => setForm(prev => prev && { ...prev, name: event.target.value })} className={inputClass} /></Field>
        <Field label="SKU"><Input required minLength={2} maxLength={40} value={form?.sku ?? ""} onChange={event => setForm(prev => prev && { ...prev, sku: event.target.value.toUpperCase() })} className={inputClass} /></Field>
        <Field label="Category"><SelectField value={form?.category ?? "jersey"} onChange={next => setForm(prev => prev && { ...prev, category: next })} options={PRODUCT_CATEGORIES} /></Field>
        <Field label="Price" hint="In major units, e.g. 39.00"><div className="flex gap-2"><Input required type="number" step="0.01" min={0} value={form?.price ?? ""} onChange={event => setForm(prev => prev && { ...prev, price: event.target.value })} className={inputClass} /><Input maxLength={3} value={form?.currency ?? "USD"} onChange={event => setForm(prev => prev && { ...prev, currency: event.target.value })} className={`${inputClass} w-20`} /></div></Field>
        <Field label="Description" className="sm:col-span-2"><Textarea maxLength={600} value={form?.description ?? ""} onChange={event => setForm(prev => prev && { ...prev, description: event.target.value })} className={textareaClass} /></Field>
        <Field label="Image URL"><Input type="url" value={form?.imageUrl ?? ""} onChange={event => setForm(prev => prev && { ...prev, imageUrl: event.target.value })} className={inputClass} /></Field>
        <Field label="Inventory label" hint="e.g. Limited run · 40 left"><Input maxLength={80} value={form?.inventoryLabel ?? ""} onChange={event => setForm(prev => prev && { ...prev, inventoryLabel: event.target.value })} className={inputClass} /></Field>
        <Field label="Badge"><Input maxLength={40} value={form?.badge ?? ""} onChange={event => setForm(prev => prev && { ...prev, badge: event.target.value })} className={inputClass} /></Field>
        <Field label="Colour"><Input maxLength={80} value={form?.color ?? ""} onChange={event => setForm(prev => prev && { ...prev, color: event.target.value })} className={inputClass} /></Field>
        <Field label="Org label" hint="Shown when the product is not tied to a clan."><Input maxLength={80} value={form?.orgLabel ?? ""} onChange={event => setForm(prev => prev && { ...prev, orgLabel: event.target.value })} className={inputClass} /></Field>
        <Field label="Clan" hint="Leave as platform for official Meno Arena merch."><SelectField value={form?.clanId ?? ""} onChange={next => setForm(prev => prev && { ...prev, clanId: next })} options={clanOptions} allLabel="Platform merch" /></Field>
        <Field label="Active"><SelectField value={form?.active ? "yes" : "no"} onChange={next => setForm(prev => prev && { ...prev, active: next === "yes" })} options={[{ value: "yes", label: "Active" }, { value: "no", label: "Inactive" }]} /></Field>
      </FormDialog>

      <ConfirmDialog open={Boolean(removeTarget)} onOpenChange={open => !open && setRemoveTarget(null)} title="Remove this product?" description={`${removeTarget?.label ?? "This product"} will be deleted. The server rejects removal when orders reference it; deactivate instead in that case.`} confirmLabel="Remove product" destructive pending={remove.isPending} onConfirm={() => removeTarget && remove.mutate({ productId: removeTarget.id })} />
    </AdminSection>
  );
}

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

export function AdminOrdersTab() {
  const orders = trpc.admin.orders.list.useQuery();
  return (
    <AdminSection title="Store orders" description="Every checkout with its line items. Refunds are issued from the Payments tab.">
      <AdminTable columns={["Order", "Customer", "Items", "Subtotal", "Total", "Status", "Reference", "Created"]} loading={orders.isLoading} error={orders.error?.message} empty={!orders.data?.length} minWidth={980}>
        {(orders.data ?? []).map(order => (
          <tr key={order.id} className="align-top">
            <td><IdChip>ORD-{order.id}</IdChip></td>
            <td>{order.user.name}{order.user.email && <span className="block text-[11px] text-white/35">{order.user.email}</span>}</td>
            <td className="whitespace-normal"><ul className="space-y-1 text-xs">{order.items.map((item, index) => <li key={`${item.productId}-${item.variantLabel ?? index}`}>{item.quantity} × {item.product?.name ?? `Product #${item.productId}`}{item.variantLabel ? <span className="text-white/40"> · {item.variantLabel}</span> : null} <span className="font-mono text-white/40">{formatCents(Number(item.unitPriceCents ?? 0), order.currency ?? "USD")}</span></li>)}</ul></td>
            <td className="font-mono">{formatCents(Number(order.subtotalCents ?? 0), order.currency ?? "USD")}</td>
            <td className="font-mono text-white">{formatCents(Number(order.totalCents ?? 0), order.currency ?? "USD")}</td>
            <td><StatusPill status={order.status} /></td>
            <td className="font-mono text-xs">{order.providerReference ?? "—"}</td>
            <td className="whitespace-nowrap">{formatDateTime(order.createdAt)}</td>
          </tr>
        ))}
      </AdminTable>
    </AdminSection>
  );
}
