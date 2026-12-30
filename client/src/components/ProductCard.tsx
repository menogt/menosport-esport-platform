import { PackagePlus, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { StoreProduct } from "@shared/phase4";
import { formatCurrency } from "@shared/phase4";

export function ProductCard({ product, onAdd }: { product: StoreProduct; onAdd: (product: StoreProduct) => void }) {
  return (
    <article className="group grid gap-4 border-t border-white/10 py-5 md:grid-cols-[7.75rem_1fr_auto] md:items-center">
      <div className="relative grid aspect-[5/4] place-items-center overflow-hidden bg-arena-panel">
        <span className="relative font-display text-4xl text-white/75">{product.org.split(" ").map(part => part[0]).join("").slice(0, 2)}</span>
        {product.badge && <span className="absolute bottom-2 left-2 bg-brand-300 px-2 py-1 text-xs font-bold text-ink">{product.badge}</span>}
      </div>
      <div>
        <p className="text-xs text-brand-300">{product.org}</p>
        <h3 className="mt-2 font-display text-xl text-white">{product.name}</h3>
        <p className="mt-1 text-xs text-white/70">{product.color}, {product.inventoryLabel}</p>
      </div>
      <div className="flex items-center justify-between gap-4 md:flex-col md:items-end">
        <strong className="text-sm text-white">{formatCurrency(product.priceCents)}</strong>
        <Button onClick={() => onAdd(product)} size="sm" className="bg-brand-300 text-ink hover:bg-brand-200 active:scale-[0.98]"><PackagePlus className="mr-2 h-4 w-4" />Add</Button>
      </div>
      <span className="sr-only"><ShoppingBag /> Product available in the demo catalog</span>
    </article>
  );
}
