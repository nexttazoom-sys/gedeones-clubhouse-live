import { supabase } from "@/integrations/supabase/client";
import {
  SEED_GALLERY_PHOTOS,
  normalizeGalleryPhotoRow,
  processGalleryImageToWebp,
  sortGalleryPhotos,
} from "@/lib/gallery";
import type {
  GalleryCategory,
  GalleryPhoto,
  GalleryPhotoUpdateInput,
} from "@/types/gallery";

export const GALLERY_BUCKET = "gallery";

type UntypedGalleryDb = {
  from: (table: string) => {
    select: (cols: string) => {
      eq: (col: string, val: unknown) => Promise<{
        data: unknown[] | null;
        error: { code?: string; message?: string } | null;
      }>;
      order: (col: string, opts?: { ascending: boolean }) => Promise<{
        data: unknown[] | null;
        error: { code?: string; message?: string } | null;
      }>;
    };
    insert: (row: unknown) => {
      select: (cols: string) => {
        single: () => Promise<{
          data: unknown | null;
          error: { code?: string; message?: string } | null;
        }>;
      };
    };
    update: (row: unknown) => {
      eq: (col: string, val: unknown) => {
        select: (cols: string) => {
          single: () => Promise<{
            data: unknown | null;
            error: { code?: string; message?: string } | null;
          }>;
        };
      };
      in: (col: string, vals: unknown[]) => Promise<{
        error: { code?: string; message?: string } | null;
      }>;
    };
    delete: () => {
      eq: (col: string, val: unknown) => Promise<{
        error: { code?: string; message?: string } | null;
      }>;
    };
  };
};

const db = () => supabase as unknown as UntypedGalleryDb;

function isMissingGalleryTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const code = error.code ?? "";
  const msg = (error.message ?? "").toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    msg.includes("could not find the table") ||
    msg.includes("does not exist")
  );
}

export async function fetchPublishedGalleryPhotos(): Promise<{
  photos: GalleryPhoto[];
  isSeedFallback: boolean;
}> {
  const { data, error } = await db()
    .from("gallery_photos")
    .select("*")
    .eq("published", true);

  if (error) {
    if (isMissingGalleryTable(error)) {
      return { photos: SEED_GALLERY_PHOTOS, isSeedFallback: true };
    }
    throw new Error("No se pudieron cargar las fotos del club.");
  }

  const normalized = (data ?? []).map((row) =>
    normalizeGalleryPhotoRow(row as Record<string, unknown>),
  );
  return { photos: sortGalleryPhotos(normalized), isSeedFallback: false };
}

export async function fetchAllAdminGalleryPhotos(): Promise<GalleryPhoto[]> {
  const { data, error } = await db()
    .from("gallery_photos")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    if (isMissingGalleryTable(error)) {
      throw new Error(
        "La tabla `gallery_photos` aún no existe en la base de datos. Aplica la migración SQL de docs/GALERIA_ADMIN.md en Lovable Cloud.",
      );
    }
    throw new Error(error.message ?? "No se pudieron cargar las fotos.");
  }

  const normalized = (data ?? []).map((row) =>
    normalizeGalleryPhotoRow(row as Record<string, unknown>),
  );
  return sortGalleryPhotos(normalized);
}

export async function uploadAdminGalleryPhoto(
  file: File,
  metadata: {
    label: string;
    alt: string;
    category: GalleryCategory;
    published?: boolean;
  },
  onProgress?: (percent: number) => void,
): Promise<GalleryPhoto> {
  onProgress?.(15);
  const { blob, path } = await processGalleryImageToWebp(file);
  onProgress?.(50);

  const { error: uploadError } = await supabase.storage.from(GALLERY_BUCKET).upload(path, blob, {
    contentType: "image/webp",
    cacheControl: "31536000",
    upsert: false,
  });

  if (uploadError) {
    throw new Error(uploadError.message || "No se pudo subir la imagen al bucket `gallery`.");
  }

  onProgress?.(80);
  const { data: pub } = supabase.storage.from(GALLERY_BUCKET).getPublicUrl(path);
  const publicUrl = pub.publicUrl;

  const { data, error: insertError } = await db()
    .from("gallery_photos")
    .insert({
      src: publicUrl,
      storage_path: path,
      alt: metadata.alt.trim() || metadata.label.trim() || "Foto del Club Deportivo Gedeones",
      label: metadata.label.trim(),
      category: metadata.category,
      published: metadata.published ?? true,
      sort_order: 0,
    })
    .select("*")
    .single();

  if (insertError) {
    await supabase.storage.from(GALLERY_BUCKET).remove([path]).catch(() => {});
    throw new Error(insertError.message ?? "No se pudo registrar la foto en la galería.");
  }

  onProgress?.(100);
  return normalizeGalleryPhotoRow(data as Record<string, unknown>);
}

export async function updateAdminGalleryPhoto(
  id: string,
  patch: GalleryPhotoUpdateInput,
): Promise<GalleryPhoto> {
  const { data, error } = await db()
    .from("gallery_photos")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    throw new Error(error.message ?? "No se pudo guardar los cambios de la foto.");
  }

  return normalizeGalleryPhotoRow(data as Record<string, unknown>);
}

export async function bulkUpdateAdminGalleryCategory(
  ids: string[],
  category: GalleryCategory,
): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await db()
    .from("gallery_photos")
    .update({ category })
    .in("id", ids);

  if (error) {
    throw new Error(error.message ?? "No se pudo actualizar la categoría en lote.");
  }
}

export async function persistAdminGalleryOrder(orderedPhotos: GalleryPhoto[]): Promise<void> {
  for (let i = 0; i < orderedPhotos.length; i++) {
    const photo = orderedPhotos[i];
    if (!photo) continue;
    const nextOrder = i + 1;
    if (photo.sort_order === nextOrder) continue;
    await updateAdminGalleryPhoto(photo.id, { sort_order: nextOrder });
  }
}

export async function deleteAdminGalleryPhoto(photo: GalleryPhoto): Promise<void> {
  const { error } = await db().from("gallery_photos").delete().eq("id", photo.id);
  if (error) {
    throw new Error(error.message ?? "No se pudo eliminar la foto.");
  }

  if (photo.storage_path) {
    await supabase.storage.from(GALLERY_BUCKET).remove([photo.storage_path]).catch(() => {});
  }
}
