import { ProductVisual } from "./ProductVisual";
import { Link } from "@tanstack/react-router";
import type { Product } from "@/config/site";
import { btnPrimary } from "./ui";

export function ProductCard({ p }: { p: Product }) {
  return (
    <div className="group flex flex-col overflow-hidden rounded-[20px] bg-navy">
      <Link to="/tienda/$id" params={{ id: p.id }} className="relative aspect-square overflow-hidden">
        <ProductVisual product={p} className="size-full transition-transform duration-500 group-hover:scale-105"/>
        <span className="absolute left-3 top-3 rounded-full bg-deep/85 px-3 py-1 text-[11px] font-bold uppercase text-orange-light">{p.cat}</span>
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-2xl">{p.name}</h3>
        <p className="mt-2 flex-1 text-sm text-mist">{p.desc}</p>
        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="font-display text-2xl font-black text-orange-light">{p.price}</span>
          <Link to="/tienda/$id" params={{ id: p.id }} className={btnPrimary}>Comprar</Link>
        </div>
      </div>
    </div>
  );
}
