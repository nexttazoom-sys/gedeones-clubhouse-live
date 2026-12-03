import { createFileRoute, Link } from "@tanstack/react-router";
import { RefreshCw, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ProductCard } from "@/components/site/ProductCard";
import { useCart } from "@/lib/cart";
import { usePublishedProducts } from "@/hooks/use-store-products";
import { STORE_FILTER_OPTIONS, mapLegacyCategoryParam } from "@/lib/store";
import { container, eyebrow, btnOutline } from "@/components/site/ui";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/tienda/")({
  validateSearch: (s: Record<string, unknown>): { categoria?: string } =>
    typeof s["categoria"] === "string" ? { categoria: s["categoria"] } : {},
  component: Page,
  head: () =>
    seo(
      "Tienda oficial | Gedeones",
      "Viste los colores de Gedeones. Camisetas, poleras Fit y accesorios oficiales. Pedidos por WhatsApp.",
    ),
});

function StoreGridSkeleton() {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="flex flex-col overflow-hidden rounded-[20px] border border-border bg-navy"
        >
          <Skeleton className="aspect-square w-full rounded-none bg-deep/60" />
          <div className="space-y-3 p-5">
            <Skeleton className="h-6 w-3/4 bg-deep/60" />
            <Skeleton className="h-4 w-full bg-deep/60" />
            <div className="flex justify-between pt-2">
              <Skeleton className="h-7 w-24 bg-deep/60" />
              <Skeleton className="h-11 w-28 rounded-full bg-deep/60" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function Page() {
  const { categoria } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { count } = useCart();
  const { data, isLoading, isError, refetch } = usePublishedProducts();

  const activeCategory = mapLegacyCategoryParam(categoria);
  const products = data?.products ?? [];
  const filtered =
    activeCategory === "todos"
      ? products
      : products.filter((p) => p.category === activeCategory);

  return (
    <section className={`${container} pt-44 pb-20`}>
      <p className={eyebrow}>Tienda oficial</p>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-5">
        <h1 className="text-6xl sm:text-8xl">Viste los colores.</h1>
        <Link to="/carrito" className={btnOutline}>
          <ShoppingBag className="size-4" aria-hidden />
          Carrito ({count})
        </Link>
      </div>

      <div className="my-8 flex flex-wrap gap-2" role="group" aria-label="Filtrar por categoría">
        {STORE_FILTER_OPTIONS.map((f) => (
          <Button
            key={f.value}
            type="button"
            variant={f.value === activeCategory ? "default" : "outline"}
            aria-pressed={f.value === activeCategory}
            onClick={() =>
              navigate({ search: f.value === "todos" ? {} : { categoria: f.value } })
            }
          >
            {f.label}
          </Button>
        ))}
      </div>

      {isLoading ? (
        <StoreGridSkeleton />
      ) : isError ? (
        <div className="rounded-[20px] border border-border bg-navy px-6 py-14 text-center">
          <p className="font-display text-3xl font-black uppercase text-foreground">
            No pudimos cargar la tienda
          </p>
          <p className="mt-2 text-sm text-mist">
            Intenta recargar en unos segundos.
          </p>
          <Button
            type="button"
            variant="outline"
            className="mt-6"
            onClick={() => void refetch()}
          >
            <RefreshCw className="size-4" aria-hidden />
            Reintentar
          </Button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-[20px] border border-border bg-navy px-6 py-14 text-center">
          <p className="font-display text-3xl font-black uppercase text-foreground">
            No hay productos disponibles en esta categoría
          </p>
          <p className="mt-2 text-sm text-mist">
            Pronto sumaremos más indumentaria oficial del club.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => (
            <ProductCard p={p} key={p.id} />
          ))}
        </div>
      )}
    </section>
  );
}
