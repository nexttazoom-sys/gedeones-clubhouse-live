import { SEED_STORE_PRODUCTS } from "@/lib/store";
import type { ProductImage, ProductStatus, StoreProduct, StoreProductInput } from "@/types/store";

export const PRODUCT_IMAGES_BUCKET = "product-images";

const STATIC_ADMIN_NOTICE =
  "En modo hosting independiente (sin base de datos externa), los productos se editan directamente en src/config/site.ts.";

export function getProductImagePublicUrl(path: string): string {
  if (!path) return "";
  if (path.startsWith("http://") || path.startsWith("https://") || path.startsWith("/")) {
    return path;
  }
  return `/images/${path}`;
}

export function resolveProductImageSrc(img: ProductImage): string {
  if (img.url) return img.url;
  return getProductImagePublicUrl(img.path);
}

export async function fetchPublishedProducts(): Promise<{
  products: StoreProduct[];
  isSeedFallback: boolean;
}> {
  return {
    products: SEED_STORE_PRODUCTS.filter((p) => p.published),
    isSeedFallback: false,
  };
}

export async function fetchPublishedProductBySlug(slug: string): Promise<StoreProduct | null> {
  return (
    SEED_STORE_PRODUCTS.find((p) => p.published && (p.slug === slug || p.id === slug)) ?? null
  );
}

export async function checkIsAdminUser(_userId: string): Promise<boolean> {
  return false;
}

export async function fetchAllAdminProducts(): Promise<StoreProduct[]> {
  return [...SEED_STORE_PRODUCTS];
}

export async function createAdminProduct(_input: StoreProductInput): Promise<StoreProduct> {
  throw new Error(STATIC_ADMIN_NOTICE);
}

export async function updateAdminProduct(
  _id: string,
  _input: StoreProductInput,
): Promise<StoreProduct> {
  throw new Error(STATIC_ADMIN_NOTICE);
}

export async function quickUpdateAdminProduct(
  _id: string,
  _patch: Partial<{ price_clp: number | null; status: ProductStatus; published: boolean }>,
): Promise<StoreProduct> {
  throw new Error(STATIC_ADMIN_NOTICE);
}

export async function uploadProductImage(_file: File): Promise<{ path: string; url?: string }> {
  throw new Error(STATIC_ADMIN_NOTICE);
}

export async function deleteProductImages(_paths: string[]): Promise<void> {
  // Sin almacenamiento remoto en modo hosting independiente
}

export async function deleteAdminProduct(_product: StoreProduct): Promise<void> {
  throw new Error(STATIC_ADMIN_NOTICE);
}
