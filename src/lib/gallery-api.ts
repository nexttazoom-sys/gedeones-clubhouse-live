import { SEED_GALLERY_PHOTOS, sortGalleryPhotos } from "@/lib/gallery";
import type {
  GalleryCategory,
  GalleryPhoto,
  GalleryPhotoUpdateInput,
} from "@/types/gallery";

export const GALLERY_BUCKET = "gallery";

const STATIC_GALLERY_NOTICE =
  "En modo hosting independiente (sin base de datos externa), las fotos del club se editan en public/images/ y src/config/site.ts.";

export async function fetchPublishedGalleryPhotos(): Promise<{
  photos: GalleryPhoto[];
  isSeedFallback: boolean;
}> {
  return {
    photos: sortGalleryPhotos(SEED_GALLERY_PHOTOS.filter((p) => p.published)),
    isSeedFallback: false,
  };
}

export async function fetchAllAdminGalleryPhotos(): Promise<GalleryPhoto[]> {
  return sortGalleryPhotos([...SEED_GALLERY_PHOTOS]);
}

export async function uploadAdminGalleryPhoto(
  _file: File,
  _metadata: {
    label: string;
    alt: string;
    category: GalleryCategory;
    published?: boolean;
  },
  _onProgress?: (percent: number) => void,
): Promise<GalleryPhoto> {
  throw new Error(STATIC_GALLERY_NOTICE);
}

export async function updateAdminGalleryPhoto(
  _id: string,
  _patch: GalleryPhotoUpdateInput,
): Promise<GalleryPhoto> {
  throw new Error(STATIC_GALLERY_NOTICE);
}

export async function bulkUpdateAdminGalleryCategory(
  _ids: string[],
  _category: GalleryCategory,
): Promise<void> {
  throw new Error(STATIC_GALLERY_NOTICE);
}

export async function persistAdminGalleryOrder(_orderedPhotos: GalleryPhoto[]): Promise<void> {
  throw new Error(STATIC_GALLERY_NOTICE);
}

export async function deleteAdminGalleryPhoto(_photo: GalleryPhoto): Promise<void> {
  throw new Error(STATIC_GALLERY_NOTICE);
}
