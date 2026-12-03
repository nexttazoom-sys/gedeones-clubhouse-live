import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Minus, Plus, RefreshCw, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ProductVisual } from "@/components/site/ProductVisual";
import { useCart } from "@/lib/cart";
import { usePublishedProduct } from "@/hooks/use-store-products";
import {
  STORE_CATEGORY_LABELS,
  buildConsultWhatsAppUrl,
  formatClp,
} from "@/lib/store";
import { getProductImagePublicUrl } from "@/lib/store-api";
import { container, eyebrow, btnPrimary, btnOutline } from "@/components/site/ui";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/tienda/$id")({
  head: () => seo("Producto | Tienda Gedeones", "Tienda oficial del Club Deportivo Gedeones."),
  component: Page,
});

function Page() {
  const { id } = Route.useParams();
  const { data: p, isLoading, isError, refetch } = usePublishedProduct(id);
  const [selectedImage, setSelectedImage] = useState(0);
  const [size, setSize] = useState("");
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const { add } = useCart();

  if (isLoading) {
    return (
      <section className={`${container} pt-40 pb-20`}>
        <Skeleton className="h-5 w-40 bg-navy" />
        <div className="mt-8 grid gap-10 md:grid-cols-2">
          <Skeleton className="aspect-square w-full rounded-[20px] bg-navy" />
          <div className="space-y-4 self-center">
            <Skeleton className="h-4 w-36 bg-navy" />
            <Skeleton className="h-12 w-3/4 bg-navy" />
            <Skeleton className="h-5 w-full bg-navy" />
            <Skeleton className="h-10 w-40 bg-navy" />
          </div>
        </div>
      </section>
    );
  }

  if (isError) {
    return (
      <section className={`${container} pt-44 pb-20 text-center`}>
        <p className="font-display text-4xl font-black uppercase">No pudimos cargar este producto</p>
        <Button type="button" variant="outline" className="mt-6" onClick={() => void refetch()}>
          <RefreshCw className="size-4" aria-hidden />
          Reintentar
        </Button>
      </section>
    );
  }

  if (!p) {
    return (
      <section className={`${container} pt-44 pb-20 text-center`}>
        <p className="font-display text-5xl font-black uppercase">Producto no encontrado</p>
        <p className="mt-3 text-mist">Este producto ya no está disponible o cambió de enlace.</p>
        <Link to="/tienda" className={`${btnPrimary} mt-8`}>
          Volver a la tienda
        </Link>
      </section>
    );
  }

  const formattedPrice = formatClp(p.price_clp);
  const isOutOfStock = p.status === "agotado";
  const hasSizes = p.sizes.length > 0;
  const effectiveSize = hasSizes ? size : "Única";
  const activeImage = p.images[selectedImage] ?? p.images[0];

  return (
    <section className={`${container} pt-40 pb-20`}>
      <Link to="/tienda" className="text-sm font-semibold text-orange-light hover:underline">
        ← Volver a la tienda
      </Link>

      <div className="mt-8 grid gap-10 md:grid-cols-2">
        <div>
          <div className="relative aspect-square w-full overflow-hidden rounded-[20px] border border-border bg-navy">
            {activeImage ? (
              <img
                src={getProductImagePublicUrl(activeImage.path)}
                alt={activeImage.alt || p.name}
                className="size-full object-cover"
              />
            ) : (
              <ProductVisual product={p} className="size-full" />
            )}
            {isOutOfStock && (
              <span className="absolute top-4 right-4 rounded-full bg-live px-3.5 py-1 text-xs font-bold uppercase text-foreground">
                Agotado
              </span>
            )}
          </div>

          {p.images.length > 1 && (
            <div className="mt-4 grid grid-cols-4 gap-3 sm:grid-cols-5">
              {p.images.map((img, idx) => (
                <button
                  key={img.path}
                  type="button"
                  onClick={() => setSelectedImage(idx)}
                  aria-label={`Ver imagen ${idx + 1} de ${p.name}`}
                  aria-pressed={idx === selectedImage}
                  className={`aspect-square cursor-pointer overflow-hidden rounded-xl border-2 bg-navy transition-colors focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring ${
                    idx === selectedImage ? "border-orange" : "border-border hover:border-orange/50"
                  }`}
                >
                  <img
                    src={getProductImagePublicUrl(img.path)}
                    alt={img.alt || `${p.name} vista ${idx + 1}`}
                    loading="lazy"
                    className="size-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="self-center">
          <p className={eyebrow}>
            {STORE_CATEGORY_LABELS[p.category]}
            {p.brand_label ? ` · ${p.brand_label}` : ""}
          </p>
          <h1 className="mt-3 text-5xl sm:text-6xl">{p.name}</h1>

          {p.short_description && <p className="mt-5 text-base text-mist">{p.short_description}</p>}
          {p.long_description && (
            <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-mist/90">
              {p.long_description}
            </p>
          )}

          <p className="mt-6 font-display text-4xl font-black text-orange-light">
            {formattedPrice ?? "Consultar precio"}
          </p>

          {hasSizes && (
            <fieldset className="mt-8">
              <legend className="mb-3 text-xs font-bold uppercase tracking-wider">Talla</legend>
              <div className="flex flex-wrap gap-2">
                {p.sizes.map((s) => (
                  <Button
                    type="button"
                    aria-pressed={s === size}
                    variant={s === size ? "default" : "outline"}
                    key={s}
                    disabled={isOutOfStock}
                    onClick={() => {
                      setSize(s);
                      setAdded(false);
                    }}
                  >
                    {s}
                  </Button>
                ))}
              </div>
            </fieldset>
          )}

          {isOutOfStock ? (
            <div className="mt-8">
              <Button type="button" variant="outline" disabled className="rounded-full px-8">
                Agotado
              </Button>
              <p className="mt-3 text-sm text-mist">
                Este producto se encuentra temporalmente sin stock.
              </p>
            </div>
          ) : !formattedPrice ? (
            <div className="mt-8 space-y-3">
              <a
                href={buildConsultWhatsAppUrl(p.name)}
                target="_blank"
                rel="noopener noreferrer"
                className={btnPrimary}
              >
                Consultar por WhatsApp
              </a>
              <p className="text-xs text-mist">
                Valor a confirmar directamente con el club por WhatsApp.
              </p>
            </div>
          ) : (
            <>
              <div className="mt-7 flex items-center gap-4">
                <span className="text-xs font-bold uppercase tracking-wider">Cantidad</span>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  aria-label="Disminuir cantidad"
                  disabled={qty <= 1}
                  onClick={() => setQty((q) => q - 1)}
                >
                  <Minus />
                </Button>
                <span className="w-6 text-center tabular-nums">{qty}</span>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  aria-label="Aumentar cantidad"
                  disabled={qty >= 20}
                  onClick={() => setQty((q) => q + 1)}
                >
                  <Plus />
                </Button>
              </div>

              <Button
                type="button"
                disabled={hasSizes && !size}
                className={`${btnPrimary} mt-8`}
                onClick={() => {
                  add({ id: p.slug, size: effectiveSize, qty });
                  setAdded(true);
                }}
              >
                {added ? <Check /> : <ShoppingBag />}
                {added ? "Agregado al carrito" : "Agregar al carrito"}
              </Button>
              {hasSizes && !size && (
                <p className="mt-2 text-xs text-mist">Selecciona una talla para agregar al carrito.</p>
              )}
              {added && (
                <p role="status" className="mt-4 text-sm text-orange-light">
                  Tu producto ya está en el carrito.
                </p>
              )}
              <div className="mt-5">
                <Link to="/carrito" className={btnOutline}>
                  Ver carrito →
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
