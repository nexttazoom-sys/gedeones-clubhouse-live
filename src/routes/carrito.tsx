import { createFileRoute, Link } from "@tanstack/react-router";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductVisual } from "@/components/site/ProductVisual";
import { useCart, buildOrderMessage, findCartProduct } from "@/lib/cart";
import { usePublishedProducts } from "@/hooks/use-store-products";
import { formatClp } from "@/lib/store";
import { getProductImagePublicUrl } from "@/lib/store-api";
import { container, btnPrimary, btnOutline } from "@/components/site/ui";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/carrito")({
  component: Page,
  head: () =>
    seo(
      "Tu carrito | Gedeones",
      "Revisa tus productos y finaliza tu pedido de la tienda Gedeones por WhatsApp.",
    ),
});

function Page() {
  const { items, remove, setQty, count } = useCart();
  const { data } = usePublishedProducts();
  const catalog = data?.products ?? [];

  const resolvedItems = items
    .map((item) => ({ item, product: findCartProduct(item.id, catalog) }))
    .filter((entry) => Boolean(entry.product));

  const purchasableItems = resolvedItems
    .filter((entry) => entry.product && entry.product.status === "disponible" && entry.product.price_clp !== null)
    .map((entry) => entry.item);

  const totalClp = resolvedItems.reduce((sum, { item, product }) => {
    if (!product || product.price_clp === null || product.status === "agotado") return sum;
    return sum + product.price_clp * item.qty;
  }, 0);

  const formattedTotal = totalClp > 0 ? formatClp(totalClp) : null;

  return (
    <section className={`${container} max-w-4xl pt-44 pb-20`}>
      <h1 className="text-6xl sm:text-7xl">Tu carrito</h1>
      {!items.length || resolvedItems.length === 0 ? (
        <div className="py-16">
          <ShoppingBag className="mb-6 size-12 text-orange-light" aria-hidden />
          <p className="mb-6 text-mist">Aún no tienes productos en el carrito.</p>
          <Link to="/tienda" className={btnPrimary}>
            Ir a la tienda
          </Link>
        </div>
      ) : (
        <>
          <div className="my-10 divide-y divide-border">
            {resolvedItems.map(({ item: i, product: p }) => {
              if (!p) return null;
              const mainImage = p.images[0];
              const priceLabel = formatClp(p.price_clp) ?? "Consultar precio";
              return (
                <div
                  key={i.id + i.size}
                  className="grid grid-cols-[80px_minmax(0,1fr)] gap-5 py-5 sm:grid-cols-[100px_minmax(0,1fr)_auto]"
                >
                  <div className="aspect-square w-full overflow-hidden rounded-xl bg-navy">
                    {mainImage ? (
                      <img
                        src={getProductImagePublicUrl(mainImage.path)}
                        alt={mainImage.alt || p.name}
                        loading="lazy"
                        className="size-full object-cover"
                      />
                    ) : (
                      <ProductVisual product={p} className="size-full" />
                    )}
                  </div>
                  <div>
                    <h2 className="text-2xl">{p.name}</h2>
                    <p className="mt-2 text-sm text-mist">
                      Talla {i.size} · {priceLabel}
                      {p.status === "agotado" ? " · Agotado" : ""}
                    </p>
                    <div className="mt-3 flex items-center gap-3">
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        disabled={i.qty <= 1}
                        aria-label={`Reducir ${p.name}`}
                        onClick={() => setQty(i.id, i.size, i.qty - 1)}
                      >
                        <Minus />
                      </Button>
                      <span className="tabular-nums">{i.qty}</span>
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        disabled={i.qty >= 20}
                        aria-label={`Aumentar ${p.name}`}
                        onClick={() => setQty(i.id, i.size, i.qty + 1)}
                      >
                        <Plus />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={`Eliminar ${p.name}`}
                        onClick={() => remove(i.id, i.size)}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="border-t border-border pt-6">
            <p className="text-lg font-semibold text-foreground">
              {count} producto(s){formattedTotal ? ` · Total: ${formattedTotal}` : " · Total a confirmar con el club"}
            </p>
            <p className="mt-2 text-xs text-mist">
              Confirmamos valores, disponibilidad y entrega por WhatsApp.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={buildOrderMessage(purchasableItems.length > 0 ? purchasableItems : items, catalog)}
                target="_blank"
                rel="noopener noreferrer"
                className={btnPrimary}
              >
                Finalizar compra por WhatsApp
              </a>
              <Link to="/tienda" className={btnOutline}>
                Seguir comprando
              </Link>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
