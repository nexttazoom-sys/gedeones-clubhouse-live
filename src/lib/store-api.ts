import { supabase } from "@/integrations/supabase/client";
import {
  SEED_STORE_PRODUCTS,
  normalizeProductRow,
  processProductImageToWebp,
} from "@/lib/store";
import { signProductImagePaths } from "@/lib/store-images.functions";
import type { ProductImage, ProductStatus, StoreProduct, StoreProductInput } from "@/types/store";

export const PRODUCT_IMAGES_BUCKET = "product-images";

// Acceso tipado a tablas creadas por migración en Lovable Cloud sin modificar el archivo generado `types.ts`.
type UntypedSupabase = {
  from: (table: string) => {
    select: (cols: string) => {
      eq: (col: string, val: unknown) => {
        order: (c: string, opts?: { ascending: boolean }) => {
          order: (c2: string, opts2?: { ascending: boolean }) => Promise<{ data: unknown[] | null; error: { code?: string; message?: string } | null }>;
        };
        maybeSingle: () => Promise<{ data: unknown | null; error: { code?: string; message?: string } | null }>;
        eq: (col2: string, val2: unknown) => {
          maybeSingle: () => Promise<{ data: unknown | null; error: { code?: string; message?: string } | null }>;
        };
      };
      order: (c: string, opts?: { ascending: boolean }) => {
        order: (c2: string, opts2?: { ascending: boolean }) => Promise<{ data: unknown[] | null; error: { code?: string; message?: string } | null }>;
      };
    };
    insert: (row: unknown) => {
      select: (cols: string) => {
        single: () => Promise<{ data: unknown | null; error: { code?: string; message?: string } | null }>;
      };
    };
    update: (row: unknown) => {
      eq: (col: string, val: unknown) => {
        select: (cols: string) => {
          single: () => Promise<{ data: unknown | null; error: { code?: string; message?: string } | null }>;
        };
      };
    };
    delete: () => {
      eq: (col: string, val: unknown) => Promise<{ error: { code?: string; message?: string } | null }>;
    };
  };
  rpc: (
    fn: string,
    args: Record<string, unknown>,
  ) => Promise<{ data: unknown; error: { code?: string; message?: string } | null }>;
};

const db = () => supabase as unknown as UntypedSupabase;

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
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

export function getProductImagePublicUrl(path: string): string {
  if (!path) return "";
  if (path.startsWith("http://") || path.startsWith("https://") || path.startsWith("/")) {
    return path;
  }
  const { data } = supabase.storage.from(PRODUCT_IMAGES_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

export function resolveProductImageSrc(img: ProductImage): string {
  if (img.url) return img.url;
  return getProductImagePublicUrl(img.path);
}

function stripEphemeralImageUrls(images: ProductImage[]): Array<{ path: string; alt: string }> {
  return images.map(({ path, alt }) => ({ path, alt }));
}

async function attachSignedUrls(products: StoreProduct[]): Promise<StoreProduct[]> {
  const paths = products.flatMap((p) => p.images.map((img) => img.path));
  if (paths.length === 0) return products;
  try {
    const signedMap = await signProductImagePaths({ data: { paths } });
    if (Object.keys(signedMap).length === 0) return products;
    return products.map((product) => ({
      ...product,
      images: product.images.map((img) => ({
        ...img,
        url: signedMap[img.path] ?? img.url,
      })),
    }));
  } catch {
    return products;
  }
}

export async function fetchPublishedProducts(): Promise<{
  products: StoreProduct[];
  isSeedFallback: boolean;
}> {
  const { data, error } = await db()
    .from("products")
    .select("*")
    .eq("published", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    if (isMissingTableError(error)) {
      return { products: SEED_STORE_PRODUCTS, isSeedFallback: true };
    }
    throw new Error("No se pudieron cargar los productos de la tienda.");
  }

  const rawProducts = (data ?? []).map((row) =>
    normalizeProductRow(row as Record<string, unknown>),
  );
  const products = await attachSignedUrls(rawProducts);
  return { products, isSeedFallback: false };
}

export async function fetchPublishedProductBySlug(slug: string): Promise<StoreProduct | null> {
  const { data, error } = await db()
    .from("products")
    .select("*")
    .eq("published", true)
    .eq("slug", slug)
    .maybeSingle();

  if (error) {
    if (isMissingTableError(error)) {
      return SEED_STORE_PRODUCTS.find((p) => p.slug === slug || p.id === slug) ?? null;
    }
    throw new Error("No se pudo cargar este producto.");
  }

  if (!data) return null;
  const [resolved] = await attachSignedUrls([
    normalizeProductRow(data as Record<string, unknown>),
  ]);
  return resolved ?? null;
}

export async function checkIsAdminUser(userId: string): Promise<boolean> {
  const rpcRes = await db().rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!rpcRes.error && typeof rpcRes.data === "boolean") {
    return rpcRes.data;
  }

  const tableRes = await db()
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();

  if (tableRes.error) return false;
  return Boolean(tableRes.data);
}

export async function fetchAllAdminProducts(): Promise<StoreProduct[]> {
  const { data, error } = await db()
    .from("products")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    if (isMissingTableError(error)) {
      throw new Error(
        "La tabla `products` aún no existe en la base de datos. Aplica la migración SQL de docs/ADMIN_SETUP.md en Lovable Cloud.",
      );
    }
    throw new Error(error.message ?? "No se pudieron cargar los productos.");
  }

  const rawProducts = (data ?? []).map((row) =>
    normalizeProductRow(row as Record<string, unknown>),
  );
  return attachSignedUrls(rawProducts);
}

export async function createAdminProduct(input: StoreProductInput): Promise<StoreProduct> {
  const cleanPayload = { ...input, images: stripEphemeralImageUrls(input.images) };
  const { data, error } = await db().from("products").insert(cleanPayload).select("*").single();
  if (error) {
    if (error.code === "23505") {
      throw new Error("Ya existe un producto con ese enlace corto (slug). Elige otro.");
    }
    throw new Error(error.message ?? "No se pudo crear el producto.");
  }
  const [resolved] = await attachSignedUrls([
    normalizeProductRow(data as Record<string, unknown>),
  ]);
  return resolved!;
}

export async function updateAdminProduct(
  id: string,
  input: StoreProductInput,
): Promise<StoreProduct> {
  const cleanPayload = { ...input, images: stripEphemeralImageUrls(input.images) };
  const { data, error } = await db()
    .from("products")
    .update(cleanPayload)
    .eq("id", id)
    .select("*")
    .single();
  if (error) {
    if (error.code === "23505") {
      throw new Error("Ya existe otro producto con ese enlace corto (slug).");
    }
    throw new Error(error.message ?? "No se pudo guardar el producto.");
  }
  const [resolved] = await attachSignedUrls([
    normalizeProductRow(data as Record<string, unknown>),
  ]);
  return resolved!;
}

export async function quickUpdateAdminProduct(
  id: string,
  patch: Partial<{ price_clp: number | null; status: ProductStatus; published: boolean }>,
): Promise<StoreProduct> {
  const { data, error } = await db()
    .from("products")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();
  if (error) {
    throw new Error(error.message ?? "No se pudo actualizar el producto.");
  }
  return normalizeProductRow(data as Record<string, unknown>);
}

export async function uploadProductImage(file: File): Promise<{ path: string; url?: string }> {
  const { blob, path } = await processProductImageToWebp(file);
  const { error } = await supabase.storage.from(PRODUCT_IMAGES_BUCKET).upload(path, blob, {
    contentType: "image/webp",
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) {
    throw new Error(error.message || "No se pudo subir la imagen al almacenamiento.");
  }
  const { data: signed } = await supabase.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .createSignedUrl(path, 3600);
  if (signed?.signedUrl) {
    return { path, url: signed.signedUrl };
  }
  return { path };
}

export async function deleteProductImages(paths: string[]): Promise<void> {
  const cleanPaths = paths.filter(
    (p) => p && !p.startsWith("http://") && !p.startsWith("https://") && !p.startsWith("/"),
  );
  if (cleanPaths.length === 0) return;
  const { error } = await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove(cleanPaths);
  if (error) {
    console.error("[admin-tienda] No se pudieron borrar imágenes del bucket.");
  }
}

export async function deleteAdminProduct(product: StoreProduct): Promise<void> {
  const { error } = await db().from("products").delete().eq("id", product.id);
  if (error) {
    throw new Error(error.message ?? "No se pudo eliminar el producto.");
  }
  await deleteProductImages(product.images.map((img) => img.path));
}
