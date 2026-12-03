import { z } from "zod";
import { waLink } from "@/config/site";
import type {
  ProductCategorySlug,
  ProductImage,
  ProductStatus,
  StoreProduct,
} from "@/types/store";

export const STORE_CATEGORY_LABELS: Record<ProductCategorySlug, string> = {
  futbol: "Fútbol",
  basquet: "Básquet",
  fit: "Fit",
  accesorios: "Accesorios",
};

export const STORE_CATEGORY_OPTIONS: { value: ProductCategorySlug; label: string }[] = [
  { value: "futbol", label: "Fútbol" },
  { value: "basquet", label: "Básquet" },
  { value: "fit", label: "Fit" },
  { value: "accesorios", label: "Accesorios" },
];

export const STORE_FILTER_OPTIONS: { value: "todos" | ProductCategorySlug; label: string }[] = [
  { value: "todos", label: "Todos" },
  ...STORE_CATEGORY_OPTIONS,
];

export function mapLegacyCategoryParam(raw?: string): "todos" | ProductCategorySlug {
  if (!raw) return "todos";
  const normalized = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  if (normalized === "futbol") return "futbol";
  if (normalized === "basquet") return "basquet";
  if (normalized === "fit") return "fit";
  if (normalized === "accesorios") return "accesorios";
  return "todos";
}

const clpFormatter = new Intl.NumberFormat("es-CL", {
  style: "currency",
  currency: "CLP",
  maximumFractionDigits: 0,
});

export function formatClp(price: number | null | undefined): string | null {
  if (typeof price !== "number" || !Number.isFinite(price) || price < 0) return null;
  return clpFormatter.format(Math.round(price));
}

export function buildConsultWhatsAppUrl(productName: string): string {
  return waLink(`Hola, quiero consultar por: ${productName}`);
}

export function slugifyProductName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export const ALLOWED_IMAGE_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_IMAGE_DIMENSION = 1600;

export const productFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Ingresa un nombre de al menos 2 caracteres")
    .max(120, "Máximo 120 caracteres"),
  slug: z
    .string()
    .trim()
    .min(2, "Ingresa un enlace corto (slug)")
    .max(80, "Máximo 80 caracteres")
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Usa solo minúsculas, números y guiones (ej. camiseta-oficial)"),
  category: z.enum(["futbol", "basquet", "fit", "accesorios"], {
    message: "Selecciona una categoría",
  }),
  brand_label: z.string().trim().max(60, "Máximo 60 caracteres").optional(),
  short_description: z.string().trim().max(140, "Máximo 140 caracteres").optional(),
  long_description: z.string().trim().max(2000, "Máximo 2000 caracteres").optional(),
  price_clp: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || (/^\d+$/.test(v) && Number(v) >= 0 && Number(v) <= 10_000_000),
      "Ingresa un monto entero en pesos entre 0 y 10.000.000, o déjalo vacío",
    ),
  sizes: z.array(z.string().trim().min(1).max(20)).max(20),
  status: z.enum(["disponible", "agotado"]),
  published: z.boolean(),
  featured: z.boolean(),
  sort_order: z.coerce
    .number()
    .int("Ingresa un número entero")
    .min(0, "Debe ser 0 o mayor")
    .max(9999, "Máximo 9999"),
});

export type ProductFormValues = z.infer<typeof productFormSchema>;

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    return "Formato no permitido. Sube solo imágenes JPG, PNG o WebP.";
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return "La imagen supera el máximo permitido de 5 MB.";
  }
  return null;
}

/** Valida, redimensiona a máx. 1600 px por lado y convierte la imagen a WebP en el navegador. */
export async function processProductImageToWebp(file: File): Promise<{ blob: Blob; path: string }> {
  const validationError = validateImageFile(file);
  if (validationError) throw new Error(validationError);

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("No se pudo leer la imagen seleccionada."));
      el.src = objectUrl;
    });

    const scale = Math.min(
      1,
      MAX_IMAGE_DIMENSION / Math.max(img.naturalWidth || 1, img.naturalHeight || 1),
    );
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Tu navegador no soporta conversión de imágenes.");
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => {
          if (b) resolve(b);
          else reject(new Error("No se pudo convertir la imagen a WebP."));
        },
        "image/webp",
        0.85,
      );
    });

    const uuid =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

    return { blob, path: `products/${uuid}.webp` };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function normalizeProductImages(raw: unknown): ProductImage[] {
  if (!Array.isArray(raw)) return [];
  const out: ProductImage[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    if (typeof rec["path"] !== "string" || !rec["path"].trim()) continue;
    out.push({
      path: rec["path"].trim(),
      alt: typeof rec["alt"] === "string" ? rec["alt"] : "",
    });
  }
  return out;
}

export function normalizeProductRow(raw: Record<string, unknown>): StoreProduct {
  const category = (
    ["futbol", "basquet", "fit", "accesorios"].includes(String(raw["category"]))
      ? raw["category"]
      : "futbol"
  ) as ProductCategorySlug;
  const status = (raw["status"] === "agotado" ? "agotado" : "disponible") as ProductStatus;
  const priceRaw = raw["price_clp"];
  const price_clp =
    typeof priceRaw === "number" && Number.isFinite(priceRaw) ? Math.round(priceRaw) : null;

  return {
    id: String(raw["id"] ?? ""),
    slug: String(raw["slug"] ?? ""),
    name: String(raw["name"] ?? ""),
    category,
    brand_label: typeof raw["brand_label"] === "string" ? raw["brand_label"] : null,
    short_description:
      typeof raw["short_description"] === "string" ? raw["short_description"] : null,
    long_description:
      typeof raw["long_description"] === "string" ? raw["long_description"] : null,
    price_clp,
    sizes: Array.isArray(raw["sizes"])
      ? raw["sizes"].filter((s): s is string => typeof s === "string" && s.trim().length > 0)
      : [],
    status,
    published: Boolean(raw["published"]),
    featured: Boolean(raw["featured"]),
    sort_order: typeof raw["sort_order"] === "number" ? raw["sort_order"] : 0,
    images: normalizeProductImages(raw["images"]),
    created_at: typeof raw["created_at"] === "string" ? raw["created_at"] : undefined,
    updated_at: typeof raw["updated_at"] === "string" ? raw["updated_at"] : undefined,
  };
}

/**
 * Respaldo inicial con los 6 productos oficiales del club (usado únicamente si la tabla `products`
 * aún no se crea en Supabase). Nunca muestra "$[PRECIO]".
 */
export const SEED_STORE_PRODUCTS: StoreProduct[] = [
  {
    id: "camiseta-futbol",
    slug: "camiseta-futbol",
    name: "Camiseta oficial de fútbol",
    category: "futbol",
    brand_label: "Club Deportivo",
    short_description: "Temporada 2027, tela respirable con escudo bordado.",
    long_description: null,
    price_clp: null,
    sizes: ["6", "8", "10", "12", "14", "S", "M", "L", "XL"],
    status: "disponible",
    published: true,
    featured: true,
    sort_order: 1,
    images: [],
  },
  {
    id: "camiseta-basquet-fundadoras",
    slug: "camiseta-basquet-fundadoras",
    name: "Camiseta Básquet Femenino · Edición Fundadoras",
    category: "basquet",
    brand_label: "Edición Fundadoras",
    short_description: "Edición limitada de la primera generación.",
    long_description: null,
    price_clp: null,
    sizes: ["10", "12", "14", "XS", "S", "M", "L"],
    status: "disponible",
    published: true,
    featured: true,
    sort_order: 2,
    images: [],
  },
  {
    id: "polera-fit",
    slug: "polera-fit",
    name: "Polera Gedeones Fit",
    category: "fit",
    brand_label: "Entrena en familia",
    short_description: "Secado rápido para tus entrenamientos funcionales.",
    long_description: null,
    price_clp: null,
    sizes: ["S", "M", "L", "XL", "XXL"],
    status: "disponible",
    published: true,
    featured: true,
    sort_order: 3,
    images: [],
  },
  {
    id: "pack-poleron-botella",
    slug: "pack-poleron-botella",
    name: "Pack polerón + botella",
    category: "accesorios",
    brand_label: "Club Deportivo",
    short_description: "Polerón de algodón y botella térmica del club.",
    long_description: null,
    price_clp: null,
    sizes: ["S", "M", "L", "XL"],
    status: "disponible",
    published: true,
    featured: true,
    sort_order: 4,
    images: [],
  },
  {
    id: "short-futbol",
    slug: "short-futbol",
    name: "Short oficial de fútbol",
    category: "futbol",
    brand_label: "Club Deportivo",
    short_description: "Short azul marino de competencia.",
    long_description: null,
    price_clp: null,
    sizes: ["6", "8", "10", "12", "14", "S", "M", "L"],
    status: "disponible",
    published: true,
    featured: false,
    sort_order: 5,
    images: [],
  },
  {
    id: "jockey",
    slug: "jockey",
    name: "Jockey Gedeones",
    category: "accesorios",
    brand_label: "Club Deportivo",
    short_description: "Bordado naranjo, talla ajustable.",
    long_description: null,
    price_clp: null,
    sizes: ["Única"],
    status: "disponible",
    published: true,
    featured: false,
    sort_order: 6,
    images: [],
  },
];
