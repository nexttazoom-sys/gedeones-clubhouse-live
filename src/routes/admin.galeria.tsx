import { useMemo, useRef, useState, type DragEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  Images,
  Loader2,
  LogOut,
  ShoppingBag,
  Trash2,
  Upload,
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
import { field } from "@/components/site/forms";
import { btnOutline, btnPrimary, container, eyebrow } from "@/components/site/ui";
import { useAdminAuth } from "@/hooks/use-admin-auth";
import {
  useAdminGalleryPhotos,
  useInvalidateGallery,
} from "@/hooks/use-gallery-photos";
import {
  GALLERY_ADMIN_CATEGORY_OPTIONS,
  GALLERY_CATEGORY_LABELS,
  validateGalleryImageFile,
} from "@/lib/gallery";
import {
  bulkUpdateAdminGalleryCategory,
  deleteAdminGalleryPhoto,
  persistAdminGalleryOrder,
  updateAdminGalleryPhoto,
  uploadAdminGalleryPhoto,
} from "@/lib/gallery-api";
import type { GalleryCategory, GalleryPhoto } from "@/types/gallery";

export const Route = createFileRoute("/admin/galeria")({
  head: () => ({
    meta: [
      { title: "Panel de Galería | Administración Gedeones" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: AdminGaleriaRoute,
});

function AdminGaleriaRoute() {
  return (
    <RequireAdmin>
      <AdminGaleriaPanel />
    </RequireAdmin>
  );
}

type UploadQueueItem = {
  id: string;
  fileName: string;
  progress: number;
  status: "uploading" | "done" | "error";
  error?: string;
};

type PhotoDraft = {
  label: string;
  alt: string;
  category: GalleryCategory;
};

function AdminGaleriaPanel() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { signOut } = useAdminAuth();
  const invalidateGallery = useInvalidateGallery();
  const { data: photos = [], isLoading, isError, error, refetch } = useAdminGalleryPhotos(true);

  const [uploadCategory, setUploadCategory] = useState<GalleryCategory>("futbol");
  const [uploadLabel, setUploadLabel] = useState("");
  const [dragging, setDragging] = useState(false);
  const [queue, setQueue] = useState<UploadQueueItem[]>([]);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkCategory, setBulkCategory] = useState<GalleryCategory>("futbol");
  const [bulkBusy, setBulkBusy] = useState(false);

  const [drafts, setDrafts] = useState<Record<string, PhotoDraft>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [reordering, setReordering] = useState(false);
  const [deletingPhoto, setDeletingPhoto] = useState<GalleryPhoto | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const getDraft = (p: GalleryPhoto): PhotoDraft =>
    drafts[p.id] ?? { label: p.label, alt: p.alt, category: p.category };

  const setDraft = (p: GalleryPhoto, patch: Partial<PhotoDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [p.id]: { ...getDraft(p), ...patch },
    }));
  };

  const isDirty = (p: GalleryPhoto): boolean => {
    const d = drafts[p.id];
    if (!d) return false;
    return d.label !== p.label || d.alt !== p.alt || d.category !== p.category;
  };

  const allSelected = useMemo(
    () => photos.length > 0 && selectedIds.size === photos.length,
    [photos.length, selectedIds.size],
  );

  const handleFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const batchItems: UploadQueueItem[] = files.map((file, idx) => ({
      id: `${Date.now()}-${idx}-${file.name}`,
      fileName: file.name,
      progress: 0,
      status: "uploading",
    }));
    setQueue((prev) => [...batchItems, ...prev].slice(0, 20));

    let successCount = 0;
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const item = batchItems[i];
      if (!file || !item) continue;

      const validationErr = validateGalleryImageFile(file);
      if (validationErr) {
        setQueue((prev) =>
          prev.map((q) =>
            q.id === item.id ? { ...q, status: "error", progress: 100, error: validationErr } : q,
          ),
        );
        toast.error(`${file.name}: ${validationErr}`);
        continue;
      }

      const defaultLabel =
        uploadLabel.trim() ||
        (uploadCategory === "general" ? "Club Deportivo Gedeones" : GALLERY_CATEGORY_LABELS[uploadCategory]);

      try {
        await uploadAdminGalleryPhoto(
          file,
          {
            label: defaultLabel,
            alt: `${defaultLabel} — Club Deportivo Gedeones`,
            category: uploadCategory,
            published: true,
          },
          (percent) => {
            setQueue((prev) =>
              prev.map((q) => (q.id === item.id ? { ...q, progress: percent } : q)),
            );
          },
        );
        setQueue((prev) =>
          prev.map((q) => (q.id === item.id ? { ...q, progress: 100, status: "done" } : q)),
        );
        successCount++;
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Error al subir la foto.";
        setQueue((prev) =>
          prev.map((q) => (q.id === item.id ? { ...q, status: "error", error: msg } : q)),
        );
        toast.error(`${file.name}: ${msg}`);
      }
    }

    if (successCount > 0) {
      await invalidateGallery();
      toast.success(
        successCount === 1
          ? "1 foto subida y publicada en la galería."
          : `${successCount} fotos subidas y publicadas en la galería.`,
      );
    }
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files?.length) {
      void handleFiles(e.dataTransfer.files);
    }
  };

  const handleSaveRow = async (p: GalleryPhoto) => {
    const d = getDraft(p);
    setSavingId(p.id);
    try {
      await updateAdminGalleryPhoto(p.id, {
        label: d.label.trim(),
        alt: d.alt.trim() || d.label.trim() || "Foto del Club Deportivo Gedeones",
        category: d.category,
      });
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[p.id];
        return next;
      });
      await invalidateGallery();
      toast.success("Cambios de la foto guardados.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudieron guardar los cambios.");
    } finally {
      setSavingId(null);
    }
  };

  const handleTogglePublished = async (p: GalleryPhoto) => {
    setSavingId(p.id);
    try {
      await updateAdminGalleryPhoto(p.id, { published: !p.published });
      await invalidateGallery();
      toast.success(p.published ? "Foto oculta en la galería pública." : "Foto publicada nuevamente.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo cambiar la visibilidad.");
    } finally {
      setSavingId(null);
    }
  };

  const handleMove = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= photos.length) return;
    const reordered = [...photos];
    const [moved] = reordered.splice(index, 1);
    if (!moved) return;
    reordered.splice(target, 0, moved);

    setReordering(true);
    try {
      await persistAdminGalleryOrder(reordered);
      await invalidateGallery();
      toast.success("Orden actualizado.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo reordenar la galería.");
    } finally {
      setReordering(false);
    }
  };

  const handleBulkApply = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setBulkBusy(true);
    try {
      await bulkUpdateAdminGalleryCategory(ids, bulkCategory);
      setSelectedIds(new Set());
      await invalidateGallery();
      toast.success(`Categoría actualizada en ${ids.length} fotos.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo actualizar en lote.");
    } finally {
      setBulkBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingPhoto) return;
    setDeletingBusy(true);
    try {
      await deleteAdminGalleryPhoto(deletingPhoto);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(deletingPhoto.id);
        return next;
      });
      await invalidateGallery();
      toast.success("Foto eliminada de la galería y del almacenamiento.");
      setDeletingPhoto(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo eliminar la foto.");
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
          <p className={eyebrow}>Administración · Fotos del club</p>
          <h1 className="mt-2 text-5xl sm:text-7xl">Gestión de galería</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link to="/admin/tienda" className={btnOutline}>
            <ShoppingBag className="size-4" aria-hidden />
            Tienda
          </Link>
          <Link to="/galeria" className={btnOutline}>
            <ExternalLink className="size-4" aria-hidden />
            Ver en la galería
          </Link>
          <Button type="button" variant="outline" onClick={() => void handleLogout()}>
            <LogOut className="size-4" aria-hidden />
            Cerrar sesión
          </Button>
        </div>
      </div>

      {/* Zona de subida múltiple */}
      <div className="mt-8 rounded-[20px] border border-border bg-navy p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <Images className="size-6 text-orange-light" aria-hidden />
          <div>
            <h2 className="text-3xl">Subir fotos nuevas</h2>
            <p className="text-sm text-mist">
              Se redimensionan automáticamente a máx. 2000 px y se convierten a WebP antes de
              publicarse.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="upload-category"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-mist"
            >
              Categoría inicial para las fotos que subas
            </label>
            <select
              id="upload-category"
              value={uploadCategory}
              onChange={(e) => setUploadCategory(e.target.value as GalleryCategory)}
              className={field}
            >
              {GALLERY_ADMIN_CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-mist">
              Elige en qué filtro aparecerán (puedes cambiarla después foto por foto).
            </p>
          </div>

          <div>
            <label
              htmlFor="upload-label"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-mist"
            >
              Etiqueta visible (opcional)
            </label>
            <input
              id="upload-label"
              type="text"
              value={uploadLabel}
              onChange={(e) => setUploadLabel(e.target.value)}
              placeholder="Ej: Fútbol Sub 12 · Torneo"
              className={field}
            />
            <p className="mt-1 text-xs text-mist">
              Texto corto que aparece sobre la esquina de la foto. Si la dejas vacía, usa el nombre
              de la categoría.
            </p>
          </div>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`mt-5 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
            dragging ? "border-orange bg-deep" : "border-border bg-deep/60"
          }`}
        >
          <Upload className="size-8 text-orange-light" aria-hidden />
          <p className="mt-3 font-semibold text-foreground">
            Arrastra y suelta una o varias fotos aquí
          </p>
          <p className="mt-1 text-xs text-mist">JPG, PNG o WebP · Máximo 8 MB por archivo</p>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="sr-only"
            aria-label="Seleccionar fotos para subir"
            onChange={(e) => {
              if (e.target.files?.length) {
                void handleFiles(e.target.files);
                e.target.value = "";
              }
            }}
          />
          <Button
            type="button"
            variant="unstyled"
            size="unstyled"
            className={`${btnPrimary} mt-4`}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="size-4" aria-hidden />
            Seleccionar fotos
          </Button>
        </div>

        {queue.length > 0 && (
          <div className="mt-5 space-y-2.5" aria-live="polite">
            {queue.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-border bg-deep px-4 py-3 text-sm"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="truncate font-medium text-foreground">{item.fileName}</span>
                  <span
                    className={`shrink-0 text-xs font-bold uppercase ${
                      item.status === "error"
                        ? "text-orange-light"
                        : item.status === "done"
                          ? "text-orange-light"
                          : "text-mist"
                    }`}
                  >
                    {item.status === "done"
                      ? "Publicada"
                      : item.status === "error"
                        ? "Error"
                        : `${item.progress}%`}
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-navy">
                  <div
                    className="h-full bg-orange transition-all duration-300 motion-reduce:transition-none"
                    style={{ width: `${item.progress}%` }}
                  />
                </div>
                {item.error && <p className="mt-1.5 text-xs text-orange-light">{item.error}</p>}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edición masiva de categoría */}
      {photos.length > 0 && (
        <div className="mt-8 flex flex-col gap-3 rounded-[20px] border border-border bg-navy p-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-foreground">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={(e) => {
                if (e.target.checked) {
                  setSelectedIds(new Set(photos.map((p) => p.id)));
                } else {
                  setSelectedIds(new Set());
                }
              }}
              className="size-4 accent-orange"
            />
            Seleccionar todas ({selectedIds.size}/{photos.length})
          </label>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={bulkCategory}
              onChange={(e) => setBulkCategory(e.target.value as GalleryCategory)}
              aria-label="Categoría para aplicar en lote"
              className={`${field} min-h-10 w-auto py-1.5 text-sm`}
            >
              {GALLERY_ADMIN_CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <Button
              type="button"
              size="sm"
              disabled={selectedIds.size === 0 || bulkBusy}
              onClick={() => void handleBulkApply()}
            >
              {bulkBusy ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <Check className="size-4" aria-hidden />
              )}
              Aplicar categoría a seleccionadas
            </Button>
          </div>
        </div>
      )}

      {/* Lista de fotos */}
      <div className="mt-6">
        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-44 w-full rounded-[20px] bg-navy" />
            ))}
          </div>
        ) : isError ? (
          <div className="rounded-[20px] border border-orange/40 bg-navy p-8 text-center">
            <p className="font-display text-3xl font-black uppercase text-foreground">
              No se pudo cargar la galería
            </p>
            <p className="mt-2 text-sm text-mist">
              {error instanceof Error ? error.message : "Error al consultar `gallery_photos`."}
            </p>
            <Button type="button" variant="outline" className="mt-5" onClick={() => void refetch()}>
              Reintentar
            </Button>
          </div>
        ) : photos.length === 0 ? (
          <div className="rounded-[20px] border border-border bg-navy p-12 text-center">
            <p className="font-display text-3xl font-black uppercase text-foreground">
              Aún no hay fotos registradas
            </p>
            <p className="mt-2 text-sm text-mist">
              Sube tus primeras fotos arriba y aparecerán automáticamente en `/galeria`.
            </p>
          </div>
        ) : (
          <div className="grid gap-4">
            {photos.map((p, index) => {
              const draft = getDraft(p);
              const dirty = isDirty(p);
              const busy = savingId === p.id;
              const checked = selectedIds.has(p.id);

              return (
                <div
                  key={p.id}
                  className="flex flex-col gap-4 rounded-[20px] border border-border bg-navy p-4 md:flex-row md:items-start"
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      aria-label={`Seleccionar foto ${p.label || p.alt}`}
                      onChange={(e) => {
                        setSelectedIds((prev) => {
                          const next = new Set(prev);
                          if (e.target.checked) next.add(p.id);
                          else next.delete(p.id);
                          return next;
                        });
                      }}
                      className="mt-1 size-4 shrink-0 accent-orange"
                    />
                    <div className="h-24 w-32 shrink-0 overflow-hidden rounded-xl bg-deep">
                      <img
                        src={p.src}
                        alt={p.alt}
                        loading="lazy"
                        className="size-full object-cover"
                      />
                    </div>
                  </div>

                  <div className="grid flex-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label
                        htmlFor={`label-${p.id}`}
                        className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-mist"
                      >
                        Etiqueta visible
                      </label>
                      <input
                        id={`label-${p.id}`}
                        type="text"
                        value={draft.label}
                        onChange={(e) => setDraft(p, { label: e.target.value })}
                        className={`${field} min-h-10 py-1.5 text-sm`}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`cat-${p.id}`}
                        className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-mist"
                      >
                        Categoría
                      </label>
                      <select
                        id={`cat-${p.id}`}
                        value={draft.category}
                        onChange={(e) =>
                          setDraft(p, { category: e.target.value as GalleryCategory })
                        }
                        className={`${field} min-h-10 py-1.5 text-sm`}
                      >
                        {GALLERY_ADMIN_CATEGORY_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor={`alt-${p.id}`}
                        className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-mist"
                      >
                        Texto alternativo (accesibilidad)
                      </label>
                      <input
                        id={`alt-${p.id}`}
                        type="text"
                        value={draft.alt}
                        onChange={(e) => setDraft(p, { alt: e.target.value })}
                        placeholder="Describe brevemente la foto sin nombres de menores"
                        className={`${field} min-h-10 py-1.5 text-sm`}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-1.5 md:w-auto md:flex-col md:items-end">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        p.published
                          ? "bg-orange text-deep"
                          : "border border-border bg-deep text-mist"
                      }`}
                    >
                      {p.published ? "Publicada" : "Oculta"}
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {dirty && (
                        <Button
                          type="button"
                          size="sm"
                          disabled={busy}
                          onClick={() => void handleSaveRow(p)}
                        >
                          {busy ? (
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
                        disabled={reordering || index === 0}
                        aria-label={`Subir foto ${p.label || index + 1}`}
                        onClick={() => void handleMove(index, -1)}
                      >
                        <ArrowUp className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        disabled={reordering || index === photos.length - 1}
                        aria-label={`Bajar foto ${p.label || index + 1}`}
                        onClick={() => void handleMove(index, 1)}
                      >
                        <ArrowDown className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        disabled={busy}
                        aria-label={p.published ? "Ocultar foto" : "Publicar foto"}
                        onClick={() => void handleTogglePublished(p)}
                      >
                        {p.published ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={`Eliminar foto ${p.label || index + 1}`}
                        onClick={() => setDeletingPhoto(p)}
                      >
                        <Trash2 className="size-4 text-orange-light" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Dialog open={Boolean(deletingPhoto)} onOpenChange={(o) => !o && setDeletingPhoto(null)}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-md rounded-[20px] border-border bg-ink p-6">
          <DialogTitle className="font-display text-3xl font-black uppercase">
            ¿Eliminar esta foto?
          </DialogTitle>
          <DialogDescription className="text-sm text-mist">
            Se eliminará «{deletingPhoto?.label || deletingPhoto?.alt}» de la galería y, si fue
            subida desde este panel, también se borrará del almacenamiento. Si solo quieres
            ocultarla temporalmente, usa el botón de ojo.
          </DialogDescription>
          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={deletingBusy}
              onClick={() => setDeletingPhoto(null)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deletingBusy}
              onClick={() => void handleConfirmDelete()}
            >
              {deletingBusy ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <Trash2 className="size-4" aria-hidden />
              )}
              Eliminar foto
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
