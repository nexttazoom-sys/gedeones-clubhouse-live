import { useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  Check,
  ExternalLink,
  EyeOff,
  Images,
  Loader2,
  LogOut,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { RequireAdmin } from "@/components/admin/RequireAdmin";
import { ProductFormDialog } from "@/components/admin/ProductFormDialog";
import { ProductVisual } from "@/components/site/ProductVisual";
import { field } from "@/components/site/forms";
import { btnOutline, btnPrimary, container, eyebrow } from "@/components/site/ui";
import { useAdminAuth } from "@/hooks/use-admin-auth";
import { useAdminProducts, useInvalidateStore } from "@/hooks/use-store-products";
import {
  STORE_CATEGORY_LABELS,
  STORE_FILTER_OPTIONS,
  formatClp,
} from "@/lib/store";
import {
  deleteAdminProduct,
  quickUpdateAdminProduct,
  resolveProductImageSrc,
} from "@/lib/store-api";
import type { ProductCategorySlug, ProductStatus, StoreProduct } from "@/types/store";

export const Route = createFileRoute("/admin/tienda")({
  head: () => ({
    meta: [
      { title: "Panel de Tienda | Administración Gedeones" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: AdminTiendaRoute,
});

function AdminTiendaRoute() {
  return (
    <RequireAdmin>
      <AdminTiendaPanel />
    </RequireAdmin>
  );
}

type QuickDraft = {
  price: string;
  status: ProductStatus;
};

function AdminTiendaPanel() {
  const navigate = useNavigate();
  const { signOut } = useAdminAuth();
  const invalidateStore = useInvalidateStore();
  const { data: products = [], isLoading, isError, error, refetch } = useAdminProducts(true);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"todos" | ProductCategorySlug>("todos");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<StoreProduct | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<StoreProduct | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, QuickDraft>>({});
  const [savingRowId, setSavingRowId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== "todos" && p.category !== categoryFilter) return false;
      if (!q) return true;
      return p.name.toLowerCase().includes(q) || p.slug.toLowerCase().includes(q);
    });
  }, [products, search, categoryFilter]);

  const existingSlugs = useMemo(() => products.map((p) => p.slug), [products]);

  const getDraft = (p: StoreProduct): QuickDraft =>
    drafts[p.id] ?? {
      price: p.price_clp !== null ? String(p.price_clp) : "",
      status: p.status,
    };

  const setDraft = (p: StoreProduct, patch: Partial<QuickDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [p.id]: { ...getDraft(p), ...patch },
    }));
  };

  const isRowDirty = (p: StoreProduct): boolean => {
    const d = drafts[p.id];
    if (!d) return false;
    const origPrice = p.price_clp !== null ? String(p.price_clp) : "";
    return d.price !== origPrice || d.status !== p.status;
  };

  const saveQuickEdit = async (p: StoreProduct) => {
    const d = getDraft(p);
    const trimmed = d.price.trim();
    if (trimmed !== "" && (!/^\d+$/.test(trimmed) || Number(trimmed) > 10_000_000)) {
      toast.error("Ingresa un precio entero válido en pesos (0 a 10.000.000) o déjalo vacío.");
      return;
    }

    setSavingRowId(p.id);
    try {
      await quickUpdateAdminProduct(p.id, {
        price_clp: trimmed === "" ? null : Number(trimmed),
        status: d.status,
      });
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[p.id];
        return next;
      });
      await invalidateStore();
      toast.success(`«${p.name}» actualizado.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo guardar el cambio rápido.");
    } finally {
      setSavingRowId(null);
    }
  };

  const handleUnpublish = async (p: StoreProduct) => {
    setDeletingBusy(true);
    try {
      await quickUpdateAdminProduct(p.id, { published: false });
      await invalidateStore();
      toast.success(`«${p.name}» fue despublicado y ya no se muestra en la tienda.`);
      setDeletingProduct(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo despublicar.");
    } finally {
      setDeletingBusy(false);
    }
  };

  const handleDelete = async (p: StoreProduct) => {
    setDeletingBusy(true);
    try {
      await deleteAdminProduct(p);
      await invalidateStore();
      toast.success(`«${p.name}» eliminado permanentemente.`);
      setDeletingProduct(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo eliminar el producto.");
    } finally {
      setDeletingBusy(false);
    }
  };

  const handleLogout = async () => {
    await signOut();
    void navigate({ to: "/admin/login", replace: true });
  };

  return (
    <section className={`${container} pt-36 pb-20 md:pt-44`}>
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className={eyebrow}>Administración · Tienda oficial</p>
          <h1 className="mt-2 text-5xl sm:text-7xl">Gestión de productos</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="unstyled"
            size="unstyled"
            className={btnPrimary}
            onClick={() => {
              setEditingProduct(null);
              setDialogOpen(true);
            }}
          >
            <Plus className="size-4" aria-hidden />
            Agregar producto
          </Button>
          <Link to="/admin/galeria" className={btnOutline}>
            <Images className="size-4" aria-hidden />
            Galería
          </Link>
          <Link to="/tienda" className={btnOutline}>
            Ver tienda
          </Link>
          <Button type="button" variant="outline" onClick={() => void handleLogout()}>
            <LogOut className="size-4" aria-hidden />
            Cerrar sesión
          </Button>
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="relative w-full md:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-mist"
            aria-hidden
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre…"
            aria-label="Buscar productos por nombre"
            className={`${field} pl-10`}
          />
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar categoría">
          {STORE_FILTER_OPTIONS.map((opt) => (
            <Button
              key={opt.value}
              type="button"
              size="sm"
              variant={categoryFilter === opt.value ? "default" : "outline"}
              onClick={() => setCategoryFilter(opt.value)}
            >
              {opt.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="mt-8">
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-20 w-full rounded-[20px] bg-navy" />
            ))}
          </div>
        ) : isError ? (
          <div className="rounded-[20px] border border-orange/40 bg-navy p-8 text-center">
            <p className="font-display text-3xl font-black uppercase text-foreground">
              No se pudieron cargar los productos
            </p>
            <p className="mt-2 text-sm text-mist">
              {error instanceof Error ? error.message : "Error al consultar la base de datos."}
            </p>
            <Button type="button" variant="outline" className="mt-5" onClick={() => void refetch()}>
              Reintentar
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-[20px] border border-border bg-navy p-12 text-center">
            <p className="font-display text-3xl font-black uppercase text-foreground">
              No se encontraron productos
            </p>
            <p className="mt-2 text-sm text-mist">
              Prueba con otro filtro o agrega un nuevo producto con el botón superior.
            </p>
          </div>
        ) : (
          <>
            {/* Tabla escritorio */}
            <div className="hidden overflow-x-auto rounded-[20px] border border-border bg-navy lg:block">
              <table className="w-full text-left">
                <thead className="border-b border-border bg-deep/70 text-[11px] font-bold uppercase tracking-wider text-mist">
                  <tr>
                    <th className="p-4">Producto</th>
                    <th className="p-4">Categoría</th>
                    <th className="p-4">Precio rápido (CLP)</th>
                    <th className="p-4">Estado</th>
                    <th className="p-4">Visibilidad</th>
                    <th className="p-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((p) => {
                    const draft = getDraft(p);
                    const dirty = isRowDirty(p);
                    const rowSaving = savingRowId === p.id;
                    const thumb = p.images[0];

                    return (
                      <tr key={p.id} className="align-middle hover:bg-deep/30">
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="size-14 shrink-0 overflow-hidden rounded-xl bg-deep">
                              {thumb ? (
                                <img
                                  src={resolveProductImageSrc(thumb)}
                                  alt={thumb.alt || p.name}
                                  loading="lazy"
                                  className="size-full object-cover"
                                />
                              ) : (
                                <ProductVisual product={p} className="size-full" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-foreground">{p.name}</p>
                              <p className="text-xs text-mist">/{p.slug}</p>
                            </div>
                          </div>
                        </td>
                        <td className="p-4 text-sm text-mist">
                          {STORE_CATEGORY_LABELS[p.category]}
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            <input
                              inputMode="numeric"
                              value={draft.price}
                              onChange={(e) => setDraft(p, { price: e.target.value })}
                              placeholder="Sin precio"
                              aria-label={`Precio de ${p.name}`}
                              className={`${field} min-h-9 w-32 py-1.5 text-sm`}
                            />
                            <span className="text-xs text-orange-light">
                              {draft.price && /^\d+$/.test(draft.price)
                                ? formatClp(Number(draft.price))
                                : "Consultar"}
                            </span>
                          </div>
                        </td>
                        <td className="p-4">
                          <select
                            value={draft.status}
                            onChange={(e) =>
                              setDraft(p, { status: e.target.value as ProductStatus })
                            }
                            aria-label={`Estado de ${p.name}`}
                            className={`${field} min-h-9 w-36 py-1.5 text-sm`}
                          >
                            <option value="disponible">Disponible</option>
                            <option value="agotado">Agotado</option>
                          </select>
                        </td>
                        <td className="p-4">
                          <div className="flex flex-wrap gap-1.5">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                p.published
                                  ? "bg-orange text-deep"
                                  : "border border-border bg-deep text-mist"
                              }`}
                            >
                              {p.published ? "Publicado" : "Oculto"}
                            </span>
                            {p.featured && (
                              <span className="rounded-full border border-orange/50 bg-deep px-2.5 py-0.5 text-[10px] font-bold uppercase text-orange-light">
                                En Home
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="flex items-center justify-end gap-1.5">
                            {dirty && (
                              <Button
                                type="button"
                                size="sm"
                                disabled={rowSaving}
                                onClick={() => void saveQuickEdit(p)}
                              >
                                {rowSaving ? (
                                  <Loader2 className="size-3.5 animate-spin" aria-hidden />
                                ) : (
                                  <Check className="size-3.5" aria-hidden />
                                )}
                                Guardar
                              </Button>
                            )}
                            <Button
                              type="button"
                              size="icon"
                              variant="outline"
                              aria-label={`Editar ${p.name}`}
                              onClick={() => {
                                setEditingProduct(p);
                                setDialogOpen(true);
                              }}
                            >
                              <Pencil className="size-4" />
                            </Button>
                            {p.published && (
                              <Link
                                to="/tienda/$id"
                                params={{ id: p.slug }}
                                aria-label={`Ver ${p.name} en tienda`}
                                className="grid size-11 place-items-center rounded-md border border-input bg-background text-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                              >
                                <ExternalLink className="size-4" />
                              </Link>
                            )}
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              aria-label={`Eliminar ${p.name}`}
                              onClick={() => setDeletingProduct(p)}
                            >
                              <Trash2 className="size-4 text-orange-light" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Tarjetas móvil y tablet */}
            <div className="grid gap-4 lg:hidden">
              {filtered.map((p) => {
                const draft = getDraft(p);
                const dirty = isRowDirty(p);
                const rowSaving = savingRowId === p.id;
                const thumb = p.images[0];

                return (
                  <div
                    key={p.id}
                    className="rounded-[20px] border border-border bg-navy p-4 space-y-4"
                  >
                    <div className="flex items-start gap-3">
                      <div className="size-16 shrink-0 overflow-hidden rounded-xl bg-deep">
                        {thumb ? (
                          <img
                            src={resolveProductImageSrc(thumb)}
                            alt={thumb.alt || p.name}
                            loading="lazy"
                            className="size-full object-cover"
                          />
                        ) : (
                          <ProductVisual product={p} className="size-full" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold uppercase text-orange-light">
                          {STORE_CATEGORY_LABELS[p.category]}
                        </p>
                        <h2 className="mt-0.5 text-xl">{p.name}</h2>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                              p.published
                                ? "bg-orange text-deep"
                                : "border border-border bg-deep text-mist"
                            }`}
                          >
                            {p.published ? "Publicado" : "Oculto"}
                          </span>
                          {p.featured && (
                            <span className="rounded-full border border-orange/50 bg-deep px-2.5 py-0.5 text-[10px] font-bold uppercase text-orange-light">
                              En Home
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-[10px] font-bold uppercase text-mist">
                          Precio CLP
                        </label>
                        <input
                          inputMode="numeric"
                          value={draft.price}
                          onChange={(e) => setDraft(p, { price: e.target.value })}
                          placeholder="Sin precio"
                          className={`${field} min-h-9 py-1.5 text-sm`}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[10px] font-bold uppercase text-mist">
                          Estado
                        </label>
                        <select
                          value={draft.status}
                          onChange={(e) =>
                            setDraft(p, { status: e.target.value as ProductStatus })
                          }
                          className={`${field} min-h-9 py-1.5 text-sm`}
                        >
                          <option value="disponible">Disponible</option>
                          <option value="agotado">Agotado</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {dirty && (
                        <Button
                          type="button"
                          size="sm"
                          disabled={rowSaving}
                          onClick={() => void saveQuickEdit(p)}
                        >
                          {rowSaving ? (
                            <Loader2 className="size-3.5 animate-spin" aria-hidden />
                          ) : (
                            <Check className="size-3.5" aria-hidden />
                          )}
                          Guardar rápido
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditingProduct(p);
                          setDialogOpen(true);
                        }}
                      >
                        <Pencil className="size-3.5" aria-hidden />
                        Editar
                      </Button>
                      {p.published && (
                        <Link
                          to="/tienda/$id"
                          params={{ id: p.slug }}
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-input px-3 text-xs font-semibold text-foreground"
                        >
                          <ExternalLink className="size-3.5" aria-hidden />
                          Ver
                        </Link>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setDeletingProduct(p)}
                      >
                        <Trash2 className="size-3.5 text-orange-light" aria-hidden />
                        Eliminar
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      <ProductFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editingProduct={editingProduct}
        existingSlugs={existingSlugs}
        onSaved={async () => {
          await invalidateStore();
        }}
      />

      <Dialog open={Boolean(deletingProduct)} onOpenChange={(o) => !o && setDeletingProduct(null)}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-md rounded-[20px] border-border bg-ink p-6">
          <DialogTitle className="font-display text-3xl font-black uppercase">
            ¿Eliminar producto?
          </DialogTitle>
          <DialogDescription className="text-sm text-mist">
            Esta acción no se puede deshacer. Se eliminará «{deletingProduct?.name}» y todas sus
            imágenes almacenadas. Si solo quieres ocultarlo temporalmente, te recomendamos
            despublicarlo.
          </DialogDescription>
          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={deletingBusy}
              onClick={() => setDeletingProduct(null)}
            >
              Cancelar
            </Button>
            {deletingProduct?.published && (
              <Button
                type="button"
                variant="secondary"
                disabled={deletingBusy}
                onClick={() => deletingProduct && void handleUnpublish(deletingProduct)}
              >
                <EyeOff className="size-4" aria-hidden />
                Despublicar (recomendado)
              </Button>
            )}
            <Button
              type="button"
              variant="destructive"
              disabled={deletingBusy}
              onClick={() => deletingProduct && void handleDelete(deletingProduct)}
            >
              {deletingBusy ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <Trash2 className="size-4" aria-hidden />
              )}
              Eliminar definitivamente
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
