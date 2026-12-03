import { useEffect, useRef, useState, type DragEvent } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowDown,
  ArrowUp,
  ImagePlus,
  Loader2,
  Plus,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { field } from "@/components/site/forms";
import { btnPrimary } from "@/components/site/ui";
import {
  STORE_CATEGORY_OPTIONS,
  formatClp,
  productFormSchema,
  slugifyProductName,
  type ProductFormValues,
} from "@/lib/store";
import {
  createAdminProduct,
  deleteProductImages,
  resolveProductImageSrc,
  updateAdminProduct,
  uploadProductImage,
} from "@/lib/store-api";
import type { ProductImage, StoreProduct, StoreProductInput } from "@/types/store";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingProduct: StoreProduct | null;
  existingSlugs: string[];
  onSaved: () => Promise<void> | void;
};

export function ProductFormDialog({
  open,
  onOpenChange,
  editingProduct,
  existingSlugs,
  onSaved,
}: Props) {
  const [images, setImages] = useState<ProductImage[]>([]);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [sizeInput, setSizeInput] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema) as Resolver<ProductFormValues>,
    defaultValues: {
      name: "",
      slug: "",
      category: "futbol",
      brand_label: "",
      short_description: "",
      long_description: "",
      price_clp: "",
      sizes: [],
      status: "disponible",
      published: false,
      featured: false,
      sort_order: 0,
    },
  });

  useEffect(() => {
    if (!open) return;
    if (editingProduct) {
      form.reset({
        name: editingProduct.name,
        slug: editingProduct.slug,
        category: editingProduct.category,
        brand_label: editingProduct.brand_label ?? "",
        short_description: editingProduct.short_description ?? "",
        long_description: editingProduct.long_description ?? "",
        price_clp: editingProduct.price_clp !== null ? String(editingProduct.price_clp) : "",
        sizes: editingProduct.sizes,
        status: editingProduct.status,
        published: editingProduct.published,
        featured: editingProduct.featured,
        sort_order: editingProduct.sort_order,
      });
      setImages(editingProduct.images);
      setSlugTouched(true);
    } else {
      form.reset({
        name: "",
        slug: "",
        category: "futbol",
        brand_label: "Club Deportivo",
        short_description: "",
        long_description: "",
        price_clp: "",
        sizes: ["S", "M", "L", "XL"],
        status: "disponible",
        published: true,
        featured: false,
        sort_order: existingSlugs.length + 1,
      });
      setImages([]);
      setSlugTouched(false);
    }
    setSizeInput("");
  }, [open, editingProduct, form, existingSlugs.length]);

  const watchName = form.watch("name");
  const watchSlug = form.watch("slug");
  const watchPrice = form.watch("price_clp");
  const watchShortDesc = form.watch("short_description") ?? "";
  const watchSizes = form.watch("sizes");
  const watchPublished = form.watch("published");
  const watchFeatured = form.watch("featured");

  useEffect(() => {
    if (!editingProduct && !slugTouched && watchName) {
      form.setValue("slug", slugifyProductName(watchName), { shouldValidate: true });
    }
  }, [watchName, slugTouched, editingProduct, form]);

  const slugDuplicate = Boolean(
    watchSlug &&
      existingSlugs.some((s) => s === watchSlug && s !== editingProduct?.slug),
  );

  const previewPrice =
    watchPrice && /^\d+$/.test(watchPrice) ? formatClp(Number(watchPrice)) : null;

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    try {
      const files = Array.from(fileList);
      const uploaded: ProductImage[] = [];
      for (const file of files) {
        const { path, url } = await uploadProductImage(file);
        uploaded.push({
          path,
          alt: form.getValues("name") || "Foto del producto",
          url,
        });
      }
      setImages((prev) => [...prev, ...uploaded]);
      toast.success(
        uploaded.length === 1
          ? "Imagen optimizada a WebP y subida."
          : `${uploaded.length} imágenes optimizadas a WebP y subidas.`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al subir imágenes.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    void handleFiles(e.dataTransfer.files);
  };

  const moveImage = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= images.length) return;
    setImages((prev) => {
      const next = [...prev];
      const current = next[index];
      const swap = next[target];
      if (!current || !swap) return prev;
      next[index] = swap;
      next[target] = current;
      return next;
    });
  };

  const makePrimary = (index: number) => {
    if (index === 0) return;
    setImages((prev) => {
      const item = prev[index];
      if (!item) return prev;
      return [item, ...prev.filter((_, i) => i !== index)];
    });
  };

  const removeImage = async (index: number) => {
    const target = images[index];
    if (!target) return;
    setImages((prev) => prev.filter((_, i) => i !== index));
    await deleteProductImages([target.path]);
    toast.success("Imagen eliminada.");
  };

  const addSizeChip = () => {
    const clean = sizeInput.trim();
    if (!clean) return;
    if (watchSizes.includes(clean)) {
      setSizeInput("");
      return;
    }
    form.setValue("sizes", [...watchSizes, clean], { shouldValidate: true });
    setSizeInput("");
  };

  const removeSizeChip = (sizeToRemove: string) => {
    form.setValue(
      "sizes",
      watchSizes.filter((s) => s !== sizeToRemove),
      { shouldValidate: true },
    );
  };

  const onSubmit = async (values: ProductFormValues) => {
    if (slugDuplicate) {
      form.setError("slug", { message: "Ese enlace corto (slug) ya está en uso." });
      return;
    }

    setSaving(true);
    try {
      const payload: StoreProductInput = {
        name: values.name.trim(),
        slug: values.slug.trim(),
        category: values.category,
        brand_label: values.brand_label?.trim() || null,
        short_description: values.short_description?.trim() || null,
        long_description: values.long_description?.trim() || null,
        price_clp: values.price_clp === "" ? null : Number(values.price_clp),
        sizes: values.sizes,
        status: values.status,
        published: values.published,
        featured: values.featured,
        sort_order: Number(values.sort_order) || 0,
        images,
      };

      if (editingProduct) {
        await updateAdminProduct(editingProduct.id, payload);
        toast.success("Producto actualizado correctamente.");
      } else {
        await createAdminProduct(payload);
        toast.success("Producto creado correctamente.");
      }

      await onSaved();
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo guardar el producto.");
    } finally {
      setSaving(false);
    }
  };

  const errs = form.formState.errors;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92svh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-[20px] border-border bg-ink p-5 sm:p-8">
        <DialogTitle className="font-display text-3xl font-black uppercase sm:text-4xl">
          {editingProduct ? "Editar producto" : "Agregar producto"}
        </DialogTitle>
        <DialogDescription className="text-sm text-mist">
          Completa los datos del producto. Los cambios se reflejan al instante en la tienda pública.
        </DialogDescription>

        <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="mt-4 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="p-name" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-mist">
                Nombre del producto *
              </label>
              <input id="p-name" className={field} {...form.register("name")} />
              <p className="mt-1 text-xs text-mist/75">Nombre visible en la tienda y en el carrito.</p>
              {errs.name && <p className="mt-1 text-xs text-orange-light" role="alert">{errs.name.message}</p>}
            </div>

            <div>
              <label htmlFor="p-slug" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-mist">
                Enlace corto (slug) *
              </label>
              <input
                id="p-slug"
                className={field}
                {...form.register("slug", {
                  onChange: () => setSlugTouched(true),
                })}
              />
              <p className="mt-1 text-xs text-mist/75">
                Parte final de la URL: /tienda/{watchSlug || "nombre-producto"}
              </p>
              {slugDuplicate && (
                <p className="mt-1 text-xs text-orange-light" role="alert">
                  Ya existe otro producto con este enlace corto.
                </p>
              )}
              {errs.slug && <p className="mt-1 text-xs text-orange-light" role="alert">{errs.slug.message}</p>}
            </div>

            <div>
              <label htmlFor="p-cat" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-mist">
                Categoría *
              </label>
              <select id="p-cat" className={field} {...form.register("category")}>
                {STORE_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-mist/75">Define en qué filtro de la tienda aparecerá.</p>
            </div>

            <div>
              <label htmlFor="p-brand" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-mist">
                Etiqueta de marca / campaña
              </label>
              <input
                id="p-brand"
                className={field}
                placeholder="Ej. Edición Fundadoras"
                {...form.register("brand_label")}
              />
              <p className="mt-1 text-xs text-mist/75">
                Texto corto visible si aún no subes fotos del producto.
              </p>
            </div>

            <div>
              <label htmlFor="p-price" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-mist">
                Precio en pesos chilenos (CLP)
              </label>
              <input
                id="p-price"
                inputMode="numeric"
                placeholder="Ej. 12990"
                className={field}
                {...form.register("price_clp")}
              />
              <p className="mt-1 text-xs text-mist/75">
                {previewPrice
                  ? `Se mostrará como: ${previewPrice}`
                  : "Déjalo vacío para mostrar «Consultar precio» y botón de WhatsApp."}
              </p>
              {errs.price_clp && (
                <p className="mt-1 text-xs text-orange-light" role="alert">
                  {errs.price_clp.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="p-status" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-mist">
                  Estado
                </label>
                <select id="p-status" className={field} {...form.register("status")}>
                  <option value="disponible">Disponible</option>
                  <option value="agotado">Agotado</option>
                </select>
              </div>
              <div>
                <label htmlFor="p-order" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-mist">
                  Orden
                </label>
                <input
                  id="p-order"
                  type="number"
                  min={0}
                  max={9999}
                  className={field}
                  {...form.register("sort_order")}
                />
              </div>
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="p-short" className="text-xs font-bold uppercase tracking-wider text-mist">
                Descripción corta
              </label>
              <span className="text-xs text-mist">{watchShortDesc.length}/140</span>
            </div>
            <input
              id="p-short"
              maxLength={140}
              className={field}
              placeholder="Resumen breve visible en las tarjetas"
              {...form.register("short_description")}
            />
            {errs.short_description && (
              <p className="mt-1 text-xs text-orange-light" role="alert">
                {errs.short_description.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="p-long" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-mist">
              Descripción larga (opcional)
            </label>
            <textarea
              id="p-long"
              rows={3}
              className={field}
              placeholder="Detalles de tela, calce, cuidados o entrega (se muestra en la ficha del producto)"
              {...form.register("long_description")}
            />
          </div>

          <div>
            <label htmlFor="p-size-input" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-mist">
              Tallas disponibles (opcional)
            </label>
            <div className="flex gap-2">
              <input
                id="p-size-input"
                value={sizeInput}
                onChange={(e) => setSizeInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addSizeChip();
                  }
                }}
                placeholder="Ej. S, M, L, 10, Única"
                className={field}
              />
              <Button type="button" variant="outline" onClick={addSizeChip}>
                <Plus className="size-4" aria-hidden />
                Agregar
              </Button>
            </div>
            <p className="mt-1 text-xs text-mist/75">
              Presiona Enter o «Agregar» por cada talla. Si no aplica, déjalo vacío.
            </p>
            {watchSizes.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {watchSizes.map((s) => (
                  <span
                    key={s}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-navy px-3 py-1 text-xs font-semibold text-foreground"
                  >
                    {s}
                    <button
                      type="button"
                      onClick={() => removeSizeChip(s)}
                      aria-label={`Quitar talla ${s}`}
                      className="cursor-pointer text-mist hover:text-orange-light"
                    >
                      <X className="size-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="grid gap-4 rounded-2xl border border-border bg-navy p-4 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <span>
                <span className="block text-sm font-bold text-foreground">Publicado</span>
                <span className="block text-xs text-mist">
                  Solo los productos publicados se ven en la tienda.
                </span>
              </span>
              <Switch
                checked={watchPublished}
                onCheckedChange={(v) => form.setValue("published", v)}
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-3">
              <span>
                <span className="block text-sm font-bold text-foreground">
                  Mostrar en la página principal
                </span>
                <span className="block text-xs text-mist">
                  Aparece en el bloque «Tienda oficial» de la Home (máx. 4).
                </span>
              </span>
              <Switch
                checked={watchFeatured}
                onCheckedChange={(v) => form.setValue("featured", v)}
              />
            </label>
          </div>

          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-mist">
              Imágenes del producto (JPG, PNG o WebP · máx. 5 MB)
            </p>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={`rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
                dragActive ? "border-orange bg-navy" : "border-border bg-deep/60"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="hidden"
                onChange={(e) => void handleFiles(e.target.files)}
              />
              <ImagePlus className="mx-auto size-8 text-orange-light" aria-hidden />
              <p className="mt-2 text-sm text-foreground">
                Arrastra imágenes aquí o selecciona archivos desde tu computador
              </p>
              <p className="mt-1 text-xs text-mist">
                Se redimensionan automáticamente a 1600 px y se convierten a WebP para cargar rápido.
              </p>
              <Button
                type="button"
                variant="outline"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="mt-4"
              >
                {uploading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                    Optimizando y subiendo…
                  </>
                ) : (
                  "Seleccionar imágenes"
                )}
              </Button>
            </div>

            {images.length > 0 && (
              <div className="mt-4 space-y-3">
                {images.map((img, idx) => (
                  <div
                    key={img.path}
                    className="grid gap-3 rounded-2xl border border-border bg-navy p-3 sm:grid-cols-[72px_minmax(0,1fr)_auto] sm:items-center"
                  >
                    <div className="relative aspect-square w-18 overflow-hidden rounded-xl bg-deep">
                      <img
                        src={resolveProductImageSrc(img)}
                        alt={img.alt || `Imagen ${idx + 1}`}
                        className="size-full object-cover"
                      />
                      {idx === 0 && (
                        <span className="absolute bottom-1 left-1 rounded bg-orange px-1.5 py-0.5 text-[9px] font-bold uppercase text-deep">
                          Principal
                        </span>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-mist">
                        Texto alternativo (accesibilidad)
                      </label>
                      <input
                        value={img.alt}
                        onChange={(e) => {
                          const nextAlt = e.target.value;
                          setImages((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, alt: nextAlt } : item)),
                          );
                        }}
                        placeholder="Describe brevemente la foto"
                        className={`${field} min-h-9 py-1.5 text-sm`}
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {idx > 0 && (
                        <Button
                          type="button"
                          size="icon"
                          variant="outline"
                          aria-label="Marcar como imagen principal"
                          onClick={() => makePrimary(idx)}
                          title="Hacer principal"
                        >
                          <Star className="size-4" />
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        disabled={idx === 0}
                        aria-label="Subir posición de imagen"
                        onClick={() => moveImage(idx, -1)}
                      >
                        <ArrowUp className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        disabled={idx === images.length - 1}
                        aria-label="Bajar posición de imagen"
                        onClick={() => moveImage(idx, 1)}
                      >
                        <ArrowDown className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label="Eliminar imagen"
                        onClick={() => void removeImage(idx)}
                      >
                        <Trash2 className="size-4 text-orange-light" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-5">
            <Button
              type="button"
              variant="outline"
              disabled={saving || uploading}
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="unstyled"
              size="unstyled"
              disabled={saving || uploading || slugDuplicate}
              className={btnPrimary}
            >
              {saving ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                  Guardando…
                </>
              ) : editingProduct ? (
                "Guardar cambios"
              ) : (
                "Crear producto"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
