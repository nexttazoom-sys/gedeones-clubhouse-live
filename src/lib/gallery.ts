import { PHOTOS, type Rama } from "@/config/site";
import type {
  GalleryCategory,
  GalleryFilterValue,
  GalleryPhoto,
} from "@/types/gallery";

export const GALLERY_MAX_FILE_BYTES = 8 * 1024 * 1024;
export const GALLERY_MAX_DIMENSION_PX = 2000;
export const GALLERY_WEBP_QUALITY = 0.85;
export const GALLERY_PAGE_SIZE = 24;

export const GALLERY_ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const GALLERY_CATEGORY_LABELS: Record<GalleryCategory, string> = {
  futbol: "Fútbol",
  basquet: "Básquet Femenino",
  fit: "Gedeones Fit",
  arqueros: "Arqueros",
  "sabado-familiar": "Sábado familiar",
  general: "General (solo en Todas)",
};

export const GALLERY_FILTER_OPTIONS: Array<{
  value: GalleryFilterValue;
  label: string;
  ramaQuery: string;
}> = [
  { value: "todas", label: "Todas", ramaQuery: "Todas" },
  { value: "futbol", label: "Fútbol", ramaQuery: "Fútbol" },
  { value: "basquet", label: "Básquet Femenino", ramaQuery: "Básquet Femenino" },
  { value: "fit", label: "Gedeones Fit", ramaQuery: "Gedeones Fit" },
  { value: "arqueros", label: "Arqueros", ramaQuery: "Arqueros" },
  { value: "sabado-familiar", label: "Sábado familiar", ramaQuery: "Sábado familiar" },
];

export const GALLERY_ADMIN_CATEGORY_OPTIONS: Array<{
  value: GalleryCategory;
  label: string;
}> = [
  { value: "futbol", label: "Fútbol" },
  { value: "basquet", label: "Básquet Femenino" },
  { value: "fit", label: "Gedeones Fit" },
  { value: "arqueros", label: "Arqueros" },
  { value: "sabado-familiar", label: "Sábado familiar" },
  { value: "general", label: "General (solo en Todas)" },
];

const RAMA_TO_CATEGORY: Record<Rama, GalleryCategory> = {
  "Fútbol": "futbol",
  "Básquet Femenino": "basquet",
  "Gedeones Fit": "fit",
  Arqueros: "arqueros",
  "Sábado familiar": "sabado-familiar",
};

const VALID_CATEGORIES = new Set<string>([
  "futbol",
  "basquet",
  "fit",
  "arqueros",
  "sabado-familiar",
  "general",
]);

export function ramaQueryToFilter(rama?: string): GalleryFilterValue {
  if (!rama) return "todas";
  const found = GALLERY_FILTER_OPTIONS.find(
    (opt) => opt.ramaQuery === rama || opt.value === rama,
  );
  return found ? found.value : "todas";
}

export function filterToRamaQuery(filter: GalleryFilterValue): string | undefined {
  if (filter === "todas") return undefined;
  return GALLERY_FILTER_OPTIONS.find((opt) => opt.value === filter)?.ramaQuery;
}

const SEED_ALT_BY_INDEX: string[] = [
  "Entrenamiento de Fútbol Sub 12 del Club Deportivo Gedeones",
  "Práctica de Básquet Femenino en gimnasio del Club Deportivo Gedeones",
  "Sesión de entrenamiento funcional Gedeones Fit",
  "Entrenamiento específico de arqueros del Club Deportivo Gedeones",
  "Actividad deportiva de Sábado familiar en el Club Deportivo Gedeones",
  "Equipo de Básquet Femenino del Club Deportivo Gedeones en cancha",
  "Entrenamiento de Fútbol Sub 10 del Club Deportivo Gedeones",
  "Circuito funcional de Gedeones Fit para apoderados y adultos",
  "Partido y entrenamiento de Fútbol Sub 14 del Club Deportivo Gedeones",
  "Jugadoras de Básquet Femenino practicando fundamentos en Gedeones",
  "Entrenamiento HIIT de Gedeones Fit en grupo",
  "Familias participando en jornada de Sábado familiar en Gedeones",
];

const SEED_BASE_TIME = Date.parse("2026-01-15T12:00:00.000Z");

export const SEED_GALLERY_PHOTOS: GalleryPhoto[] = PHOTOS.map((p, index) => ({
  id: `seed-gallery-${String(index + 1).padStart(2, "0")}`,
  src: p.img,
  storage_path: null,
  alt: SEED_ALT_BY_INDEX[index] ?? `${p.label} — Club Deportivo Gedeones`,
  label: p.label,
  category: RAMA_TO_CATEGORY[p.rama] ?? "general",
  published: true,
  sort_order: index + 1,
  created_at: new Date(SEED_BASE_TIME - index * 60_000).toISOString(),
}));

export function normalizeGalleryPhotoRow(row: Record<string, unknown>): GalleryPhoto {
  const rawCategory = String(row["category"] ?? "general");
  const category: GalleryCategory = VALID_CATEGORIES.has(rawCategory)
    ? (rawCategory as GalleryCategory)
    : "general";

  return {
    id: String(row["id"] ?? ""),
    src: String(row["src"] ?? ""),
    storage_path: typeof row["storage_path"] === "string" ? row["storage_path"] : null,
    alt: String(row["alt"] ?? row["label"] ?? "Foto del Club Deportivo Gedeones"),
    label: String(row["label"] ?? ""),
    category,
    published: row["published"] !== false,
    sort_order: Number(row["sort_order"] ?? 0) || 0,
    created_at: String(row["created_at"] ?? new Date().toISOString()),
  };
}

/**
 * Orden público de la galería:
 * - Fotos con `sort_order === 0` (recién subidas) aparecen primero, de la más nueva a la más antigua (`created_at` DESC).
 * - Fotos con `sort_order > 0` (orden manual o seed) respetan `sort_order` ASC y luego `created_at` DESC.
 */
export function sortGalleryPhotos(photos: GalleryPhoto[]): GalleryPhoto[] {
  return [...photos].sort((a, b) => {
    const aPinned = a.sort_order > 0;
    const bPinned = b.sort_order > 0;
    if (!aPinned && bPinned) return -1;
    if (aPinned && !bPinned) return 1;
    if (aPinned && bPinned && a.sort_order !== b.sort_order) {
      return a.sort_order - b.sort_order;
    }
    return Date.parse(b.created_at) - Date.parse(a.created_at);
  });
}

export function filterGalleryPhotos(
  photos: GalleryPhoto[],
  filter: GalleryFilterValue,
): GalleryPhoto[] {
  if (filter === "todas") return photos;
  return photos.filter((p) => p.category === filter);
}

export function validateGalleryImageFile(file: { type: string; size: number }): string | null {
  if (!GALLERY_ALLOWED_MIME.has(file.type)) {
    return "Formato no permitido. Usa JPG, PNG o WebP.";
  }
  if (file.size > GALLERY_MAX_FILE_BYTES) {
    return "La foto supera el límite de 8 MB.";
  }
  return null;
}

export function buildGalleryStoragePath(): string {
  const uuid =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `gallery/${uuid}.webp`;
}

export async function processGalleryImageToWebp(
  file: File,
): Promise<{ blob: Blob; path: string }> {
  const validationError = validateGalleryImageFile(file);
  if (validationError) throw new Error(validationError);

  const path = buildGalleryStoragePath();

  if (typeof document === "undefined" || typeof URL === "undefined") {
    return { blob: file, path };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("No se pudo leer la imagen seleccionada."));
      el.src = objectUrl;
    });

    const maxSide = Math.max(img.naturalWidth || 1, img.naturalHeight || 1);
    const scale = maxSide > GALLERY_MAX_DIMENSION_PX ? GALLERY_MAX_DIMENSION_PX / maxSide : 1;
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return { blob: file, path };
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", GALLERY_WEBP_QUALITY),
    );
    if (!blob) throw new Error("No se pudo convertir la foto a WebP.");
    return { blob, path };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
