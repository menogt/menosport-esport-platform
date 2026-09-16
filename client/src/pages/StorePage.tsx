import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { Minus, PackageCheck, PackagePlus, Plus, Receipt, Search, ShieldCheck, ShoppingBag, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { PRODUCT_CATEGORIES, formatCents, type ProductCategory } from "@shared/arena";
import PublicLayout from "@/components/site/PublicLayout";
import { EmptyState, ErrorNotice, PageHeading, Panel, SkeletonBlock } from "@/components/site/Primitives";
import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";

type CartLine = { productId: number; sku: string; name: string; priceCents: number; currency: string; quantity: number; variantLabel: string; orgLabel: string };
/**
 * Server rows are spread from `Record<string, any>` on the database path, so the
 * inferred tRPC output only carries the common keys. These views name the fields
 * the API actually returns (see `server/domain/commerce.ts` and `server/domain/seed.ts`).
 */
type CatalogProduct = { id: number; sku: string; name: string; description?: string | null; category: ProductCategory; priceCents: number; currency: string; imageUrl?: string | null; inventoryLabel?: string | null; badge?: string | null; color?: string | null; orgLabel?: string | null; clanId?: number | null; clan?: { name: string; tag: string } | null };
type OrderItemView = { id: number; productId: number; quantity: number; unitPriceCents: number; variantLabel?: string | null; product: { id?: number; sku?: string; name?: string } | null };
type OrderView = { id: number; status?: string | null; currency?: string | null; totalCents: number; createdAt?: string | Date | null; providerReference?: string | null; items: OrderItemView[]; payment: { reference?: string | null; provider?: string | null } | null };

const CATEGORY_LABEL: Record<ProductCategory, string> = { jersey: "Jerseys", hoodie: "Hoodies", accessory: "Accessories", digital: "Digital" };
const CART_KEY = "meno-arena-cart";
const ORG_TONES = ["#d8ff62", "#89c7ff", "#c4a8ff", "#ffab78"];
const fieldClass = "border-white/10 bg-black/30 text-white placeholder:text-white/30";

const initials = (label?: string | null) => (label ?? "MA").split(/\s+/).map(part => part[0]).join("").slice(0, 2).toUpperCase();
const lineKey = (line: Pick<CartLine, "productId" | "variantLabel">) => `${line.productId}::${line.variantLabel}`;

function loadCart(): CartLine[] {
  try {
    const raw = localStorage.getItem(CART_KEY);
    const parsed = raw ? (JSON.parse(raw) as CartLine[]) : [];
    return Array.isArray(parsed) ? parsed.filter(line => line && typeof line.productId === "number" && line.quantity > 0) : [];
  } catch { return []; }
}

function ProductArt({ product, className }: { product: CatalogProduct; className?: string }) {
  const tone = ORG_TONES[(product.clanId ?? 0) % ORG_TONES.length];
  return (
    <div className={cn("relative grid place-items-center overflow-hidden bg-[#121712]", className)} style={{ backgroundImage: `radial-gradient(circle at 75% 20%, color-mix(in srgb, ${tone} 28%, transparent), transparent 42%)` }}>
      {product.imageUrl ? <img src={product.imageUrl} alt={product.name} loading="lazy" className="absolute inset-0 h-full w-full object-cover" /> : <span className="font-display text-5xl font-semibold tracking-[-0.08em] text-white/70">{initials(product.orgLabel)}</span>}
      {product.badge && <span className="absolute bottom-3 left-3 bg-lime-300 px-2 py-1 font-mono text-[8px] font-bold uppercase tracking-[0.14em] text-black">{product.badge}</span>}
      <span className="absolute right-3 top-3 rounded-full bg-black/50 px-2 py-1 font-mono text-[9px] uppercase tracking-[0.14em] text-white/70 backdrop-blur">{CATEGORY_LABEL[product.category]}</span>
    </div>
  );
}

function ProductDialog({ sku, onClose, onAdd }: { sku: string | null; onClose: () => void; onAdd: (product: CatalogProduct, quantity: number, variantLabel: string) => void }) {
  const product = trpc.store.product.useQuery({ sku: sku ?? "" }, { enabled: Boolean(sku), retry: false });
  const item = product.data as CatalogProduct | undefined;
  const [quantity, setQuantity] = useState(1);
  const [variant, setVariant] = useState("");
  useEffect(() => { setQuantity(1); setVariant(""); }, [sku]);
  return (
    <Dialog open={Boolean(sku)} onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent showCloseButton={false} className="w-[min(96vw,900px)] overflow-hidden border-white/15 bg-[#0d110d] p-0 text-white sm:max-w-[900px]">
        {product.isLoading ? <SkeletonBlock className="m-6 h-72" /> : product.error || !item ? (
          <div className="p-6"><ErrorNotice message={product.error?.message ?? "Product unavailable"} /><Button type="button" variant="outline" onClick={onClose} className="mt-4 border-white/15 text-white hover:bg-white/10">Close</Button></div>
        ) : (
          <div className="grid md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <ProductArt product={item} className="aspect-square md:aspect-auto md:min-h-[420px]" />
            <div className="flex flex-col p-6 md:p-8">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-lime-300">{item.orgLabel ?? "Meno Arena"}{item.clan ? ` · ${item.clan.tag}` : ""}</p>
                  <DialogTitle className="mt-2 font-display text-2xl font-semibold tracking-[-0.04em] text-white md:text-3xl">{item.name}</DialogTitle>
                </div>
                <Button type="button" variant="outline" size="icon" onClick={onClose} className="shrink-0 border-white/15 bg-transparent text-white hover:bg-white/10" aria-label="Close"><X className="h-4 w-4" /></Button>
              </div>
              <DialogDescription className="mt-3 text-sm leading-6 text-white/55">{item.description ?? "No description."}</DialogDescription>
              <dl className="mt-5 grid grid-cols-2 gap-3 font-mono text-[10px] uppercase tracking-[0.14em] text-white/45">
                <div><dt>SKU</dt><dd className="mt-1 text-white/80">{item.sku}</dd></div>
                <div><dt>Colourway</dt><dd className="mt-1 text-white/80">{item.color ?? "—"}</dd></div>
                <div><dt>Availability</dt><dd className="mt-1 text-white/80">{item.inventoryLabel ?? "In stock"}</dd></div>
                <div><dt>Price</dt><dd className="mt-1 text-white/80">{formatCents(item.priceCents, item.currency)}</dd></div>
              </dl>
              <div className="mt-6 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                <div className="space-y-1.5"><Label htmlFor="variant" className="text-white/70">Size / variant</Label><Input id="variant" value={variant} onChange={event => setVariant(event.target.value)} maxLength={60} placeholder={item.category === "digital" ? "Licence (optional)" : "e.g. M"} className={fieldClass} /></div>
                <div className="space-y-1.5"><Label className="text-white/70">Quantity</Label><div className="flex h-9 items-center rounded-md border border-white/10 bg-black/30"><button type="button" onClick={() => setQuantity(value => Math.max(1, value - 1))} className="px-3 text-white/60 hover:text-white" aria-label="Decrease"><Minus className="h-3.5 w-3.5" /></button><span className="w-8 text-center font-mono text-sm">{quantity}</span><button type="button" onClick={() => setQuantity(value => Math.min(99, value + 1))} className="px-3 text-white/60 hover:text-white" aria-label="Increase"><Plus className="h-3.5 w-3.5" /></button></div></div>
              </div>
              <Button type="button" onClick={() => { onAdd(item, quantity, variant.trim()); onClose(); }} className="mt-5 w-full bg-lime-300 text-black hover:bg-lime-200"><PackagePlus className="h-4 w-4" /> Add to cart · {formatCents(item.priceCents * quantity, item.currency)}</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function OrderHistory() {
  const orders = trpc.store.orders.mine.useQuery();
  const rows = (orders.data ?? []) as OrderView[];
  return (
    <Panel eyebrow="Sandbox orders" title="Order history">
      {orders.isLoading ? <SkeletonBlock className="h-24" /> : orders.error ? <ErrorNotice message={orders.error.message} /> : !rows.length ? (
        <p className="text-sm text-white/45">No sandbox orders yet. Checkout creates one instantly — nothing is charged.</p>
      ) : (
        <ul className="divide-y divide-white/10">
          {rows.map(order => (
            <li key={order.id} className="py-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-xs text-white/70">Order #{order.id} · {order.createdAt ? new Date(order.createdAt).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" }) : ""}</p>
                <div className="flex items-center gap-2"><StatusPill status={String(order.status ?? "pending")} label={String(order.status ?? "pending").replace(/_/g, " ")} /><span className="font-mono text-sm font-bold text-white">{formatCents(order.totalCents, order.currency ?? "USD")}</span></div>
              </div>
              <ul className="mt-2 space-y-1 text-xs text-white/55">
                {(order.items ?? []).map(item => <li key={item.id}>{item.quantity} × {item.product?.name ?? `Product #${item.productId}`}{item.variantLabel && item.variantLabel !== "default" ? ` (${item.variantLabel})` : ""} — {formatCents(item.unitPriceCents * item.quantity, order.currency ?? "USD")}</li>)}
              </ul>
              {order.payment?.reference && <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.14em] text-white/35">Ref {order.payment.reference} · {order.payment.provider}</p>}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/** `/store` — merch catalog from `store.catalog`, local cart, and the sandbox `store.checkout`. */
export default function StorePage() {
  const { user, isAuthenticated, loading } = useAuth();
  const utils = trpc.useUtils();
  const [category, setCategory] = useState<ProductCategory | "">("");
  const [clanId, setClanId] = useState<number | "">("");
  const [search, setSearch] = useState("");
  const [activeSku, setActiveSku] = useState<string | null>(null);
  const [cart, setCart] = useState<CartLine[]>(() => loadCart());
  const [email, setEmail] = useState("");
  const [receipt, setReceipt] = useState<any | null>(null);

  useEffect(() => { try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch { /* storage unavailable */ } }, [cart]);
  useEffect(() => { if (user?.email && !email) setEmail(user.email); }, [user?.email, email]);

  const catalog = trpc.store.catalog.useQuery({ category: category || undefined, clanId: clanId || undefined, search: search.trim() || undefined });
  const products = (catalog.data ?? []) as CatalogProduct[];
  const facets = trpc.store.catalog.useQuery({});
  const orgs = useMemo(() => {
    const map = new Map<number, string>();
    for (const product of (facets.data ?? []) as CatalogProduct[]) if (product.clanId && product.clan) map.set(product.clanId, `${product.clan.tag} · ${product.clan.name}`);
    return Array.from(map.entries());
  }, [facets.data]);

  const checkout = trpc.store.checkout.useMutation({
    onSuccess: result => {
      setReceipt(result);
      setCart([]);
      toast.success(`Sandbox order #${result.order.id} settled.`);
      void utils.store.orders.mine.invalidate();
    },
    onError: error => toast.error(error.message),
  });

  const addToCart = (product: CatalogProduct, quantity = 1, variantLabel = "") => {
    const line: CartLine = { productId: product.id, sku: product.sku, name: product.name, priceCents: product.priceCents, currency: product.currency, quantity, variantLabel: variantLabel || "default", orgLabel: product.orgLabel ?? "Meno Arena" };
    setCart(lines => {
      const existing = lines.find(entry => lineKey(entry) === lineKey(line));
      return existing ? lines.map(entry => (lineKey(entry) === lineKey(line) ? { ...entry, quantity: Math.min(99, entry.quantity + quantity) } : entry)) : [...lines, line];
    });
    toast.success(`${product.name} added to the cart.`);
  };
  const setQuantity = (key: string, quantity: number) => setCart(lines => lines.flatMap(line => (lineKey(line) !== key ? [line] : quantity <= 0 ? [] : [{ ...line, quantity: Math.min(99, quantity) }])));
  const subtotal = cart.reduce((sum, line) => sum + line.priceCents * line.quantity, 0);
  const count = cart.reduce((sum, line) => sum + line.quantity, 0);
  const currency = cart[0]?.currency ?? "USD";

  const placeOrder = () => {
    if (!cart.length) return;
    checkout.mutate({ items: cart.map(line => ({ productId: line.productId, quantity: line.quantity, variantLabel: line.variantLabel === "default" ? undefined : line.variantLabel })), email: email.trim() || undefined });
  };

  return (
    <PublicLayout>
      <div className="page-shell py-12 md:py-16">
        <PageHeading eyebrow="Merch bay" title="Wear your circuit." description="Official Meno Arena drops and clan-branded merchandise. Checkout runs in sandbox mode: orders are recorded instantly and no money moves." action={<span className="inline-flex items-center gap-2 rounded-full border border-amber-300/40 bg-amber-300/10 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-amber-200"><ShieldCheck className="h-3.5 w-3.5" /> Sandbox · no payment provider connected</span>} />

        <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_21rem]">
          <section className="min-w-0">
            <div className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-white/[0.03] p-4 md:p-5">
              <div className="flex flex-wrap gap-2" aria-label="Filter by category">
                {([["", "Everything"], ...PRODUCT_CATEGORIES.map(value => [value, CATEGORY_LABEL[value]])] as Array<[ProductCategory | "", string]>).map(([value, label]) => (
                  <button key={value || "all"} type="button" onClick={() => setCategory(value)} className={cn("rounded-full border px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] transition-colors", category === value ? "border-lime-300 bg-lime-300/10 text-lime-300" : "border-white/15 text-white/60 hover:border-white/40 hover:text-white")}>{label}</button>
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,14rem)]">
                <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/35" /><Input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search products, orgs, SKUs" aria-label="Search the catalog" className={cn(fieldClass, "pl-9")} /></div>
                <select value={clanId} onChange={event => setClanId(event.target.value ? Number(event.target.value) : "")} aria-label="Filter by organisation" className="h-9 rounded-md border border-white/10 bg-black/30 px-3 text-sm text-white outline-none focus-visible:border-lime-300/60">
                  <option value="">All organisations</option>
                  {orgs.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                </select>
              </div>
            </div>

            <div className="mt-6">
              {catalog.isLoading ? (
                <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }, (_, index) => <SkeletonBlock key={index} className="aspect-[4/5]" />)}</div>
              ) : catalog.error ? (
                <ErrorNotice message={catalog.error.message} />
              ) : !products.length ? (
                <EmptyState icon={ShoppingBag} title="Nothing matches" description="Try a different category, organisation, or search term." action={<Button type="button" variant="outline" onClick={() => { setCategory(""); setClanId(""); setSearch(""); }} className="border-white/15 text-white hover:bg-white/10">Reset filters</Button>} />
              ) : (
                <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {products.map(product => (
                    <article key={product.id} className="group flex flex-col overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] transition-colors hover:border-lime-300/40">
                      <button type="button" onClick={() => setActiveSku(product.sku)} className="text-left" aria-label={`View ${product.name}`}><ProductArt product={product} className="aspect-[5/4]" /></button>
                      <div className="flex flex-1 flex-col p-5">
                        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-lime-300">{product.orgLabel ?? "Meno Arena"}</p>
                        <button type="button" onClick={() => setActiveSku(product.sku)} className="mt-2 text-left font-display text-xl font-semibold tracking-[-0.03em] text-white hover:text-lime-300">{product.name}</button>
                        <p className="mt-1 text-xs text-white/45">{product.color ?? ""}{product.color && product.inventoryLabel ? " · " : ""}{product.inventoryLabel ?? ""}</p>
                        <div className="mt-auto flex items-center justify-between gap-3 border-t border-white/10 pt-4">
                          <strong className="font-mono text-sm text-white">{formatCents(product.priceCents, product.currency)}</strong>
                          <Button type="button" size="sm" onClick={() => addToCart(product)} className="bg-lime-300 text-black hover:bg-lime-200 active:scale-[0.98]"><PackagePlus className="h-4 w-4" /> Add</Button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>

            {!loading && isAuthenticated && <div className="mt-12"><OrderHistory /></div>}
          </section>

          <aside className="h-fit space-y-4 lg:sticky lg:top-24">
            <Panel eyebrow="Cart" title={<span className="inline-flex items-center gap-3">Your cart <span className="grid h-6 min-w-6 place-items-center rounded-full bg-lime-300 px-2 font-mono text-[11px] font-bold text-black">{count}</span></span>} className="bg-[#0d110d]">
              {cart.length === 0 ? (
                <div className="py-6 text-center"><ShoppingBag className="mx-auto h-7 w-7 text-white/25" /><p className="mt-3 text-sm text-white/50">Your cart is waiting for a drop.</p></div>
              ) : (
                <ul className="divide-y divide-white/10">
                  {cart.map(line => {
                    const key = lineKey(line);
                    return (
                      <li key={key} className="flex items-start gap-3 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-white">{line.name}</p>
                          <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-white/40">{line.orgLabel}{line.variantLabel !== "default" ? ` · ${line.variantLabel}` : ""}</p>
                          <div className="mt-2 inline-flex h-7 items-center rounded-md border border-white/10 bg-black/30"><button type="button" onClick={() => setQuantity(key, line.quantity - 1)} className="px-2 text-white/60 hover:text-white" aria-label="Decrease quantity"><Minus className="h-3 w-3" /></button><span className="w-7 text-center font-mono text-xs">{line.quantity}</span><button type="button" onClick={() => setQuantity(key, line.quantity + 1)} className="px-2 text-white/60 hover:text-white" aria-label="Increase quantity"><Plus className="h-3 w-3" /></button></div>
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          <span className="font-mono text-xs text-white/80">{formatCents(line.priceCents * line.quantity, line.currency)}</span>
                          <button type="button" onClick={() => setQuantity(key, 0)} className="text-white/35 hover:text-red-200" aria-label={`Remove ${line.name}`}><Trash2 className="h-3.5 w-3.5" /></button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              <div className="mt-5 border-t border-white/10 pt-4">
                <div className="flex justify-between font-mono text-xs text-white/55"><span>Subtotal</span><span className="text-white">{formatCents(subtotal, currency)}</span></div>
                <div className="mt-1 flex justify-between font-mono text-xs text-white/55"><span>Shipping &amp; tax</span><span className="text-white/70">Not calculated (sandbox)</span></div>
                {loading ? <SkeletonBlock className="mt-5 h-10" /> : isAuthenticated ? (
                  <>
                    <div className="mt-4 space-y-1.5"><Label htmlFor="receipt-email" className="text-white/70">Receipt email</Label><Input id="receipt-email" type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@yourorg.gg" className={fieldClass} /></div>
                    <Button type="button" onClick={placeOrder} disabled={cart.length === 0 || checkout.isPending} className="mt-4 w-full bg-lime-300 text-black hover:bg-lime-200 disabled:bg-white/10 disabled:text-white/35"><Receipt className="h-4 w-4" /> {checkout.isPending ? "Settling sandbox order…" : `Sandbox checkout · ${formatCents(subtotal, currency)}`}</Button>
                  </>
                ) : (
                  <Button asChild className="mt-5 w-full bg-lime-300 text-black hover:bg-lime-200"><Link href="/login">Sign in to check out</Link></Button>
                )}
                <p className="mt-3 text-[11px] leading-5 text-white/35">Sandbox storefront: no card details are collected and no money moves. Orders settle immediately with an <code className="font-mono">sbx_</code> reference so the flow can be exercised end to end.</p>
              </div>
            </Panel>

            {receipt && (
              <Panel eyebrow="Order confirmed" title={<span className="inline-flex items-center gap-2"><PackageCheck className="h-5 w-5 text-lime-300" /> Sandbox order #{receipt.order.id}</span>} className="border-lime-300/30 bg-lime-300/[0.05]" action={<button type="button" onClick={() => setReceipt(null)} className="text-white/40 hover:text-white" aria-label="Dismiss receipt"><X className="h-4 w-4" /></button>}>
                <ul className="space-y-1 text-xs text-white/70">
                  {(receipt.items ?? []).map((item: any) => <li key={item.id}>{item.quantity} × {item.product?.name ?? `Product #${item.productId}`}{item.variantLabel && item.variantLabel !== "default" ? ` (${item.variantLabel})` : ""}</li>)}
                </ul>
                <div className="mt-3 flex justify-between border-t border-white/10 pt-3 font-mono text-xs"><span className="text-white/55">Total</span><span className="font-bold text-white">{formatCents(receipt.order.totalCents, receipt.order.currency ?? "USD")}</span></div>
                <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.14em] text-white/40">Ref {receipt.payment?.reference ?? receipt.order.providerReference} · {receipt.receiptEmail ? `receipt to ${receipt.receiptEmail}` : "no receipt email"}</p>
              </Panel>
            )}
          </aside>
        </div>
      </div>

      <ProductDialog sku={activeSku} onClose={() => setActiveSku(null)} onAdd={addToCart} />
    </PublicLayout>
  );
}
