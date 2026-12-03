import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { ProductVisual } from "./ProductVisual";
import {
  STORE_CATEGORY_LABELS,
  buildConsultWhatsAppUrl,
  formatClp,
} from "@/lib/store";
import { getProductImagePublicUrl } from "@/lib/store-api";
import type { StoreProduct } from "@/types/store";
import { btnPrimary } from "./ui";

export function ProductCard({ p }: { p: StoreProduct }) {
  const mainImage = p.images[0];
  const formattedPrice = formatClp(p.price_clp);
  const isOutOfStock = p.status === "agotado";

  return (
    <div className="group flex flex-col overflow-hidden rounded-[20px] border border-border bg-navy">
      <Link
        to="/tienda/$id"
        params={{ id: p.slug }}
        className="relative aspect-square overflow-hidden bg-deep focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
      >
        {mainImage ? (
          <img
            src={getProductImagePublicUrl(mainImage.path)}
            alt={mainImage.alt || p.name}
            loading="lazy"
            className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <ProductVisual
            product={p}
            className="size-full transition-transform duration-500 group-hover:scale-105"
          />
        )}
        <span className="absolute left-3 top-3 rounded-full bg-deep/85 px-3 py-1 text-[11px] font-bold uppercase text-orange-light backdrop-blur-xs">
          {STORE_CATEGORY_LABELS[p.category]}
        </span>
        {isOutOfStock && (
          <span className="absolute right-3 top-3 rounded-full bg-live px-3 py-1 text-[11px] font-bold uppercase text-foreground">
            Agotado
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <Link
          to="/tienda/$id"
          params={{ id: p.slug }}
          className="focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        >
          <h3 className="text-2xl transition-colors group-hover:text-orange-light">{p.name}</h3>
        </Link>
        {p.short_description && (
          <p className="mt-2 flex-1 text-sm text-mist">{p.short_description}</p>
        )}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-2">
          <span className="font-display text-2xl font-black text-orange-light">
            {formattedPrice ?? "Consultar precio"}
          </span>

          {isOutOfStock ? (
            <Button type="button" variant="outline" disabled className="rounded-full">
              Agotado
            </Button>
          ) : formattedPrice ? (
            <Link to="/tienda/$id" params={{ id: p.slug }} className={btnPrimary}>
              Comprar
            </Link>
          ) : (
            <a
              href={buildConsultWhatsAppUrl(p.name)}
              target="_blank"
              rel="noopener noreferrer"
              className={`${btnPrimary} px-4 text-xs`}
            >
              Consultar por WhatsApp
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
