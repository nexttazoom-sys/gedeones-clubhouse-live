export type ProductCategorySlug = "futbol" | "basquet" | "fit" | "accesorios";
export type ProductStatus = "disponible" | "agotado";

export interface ProductImage {
  path: string;
  alt: string;
}

export interface StoreProduct {
  id: string;
  slug: string;
  name: string;
  category: ProductCategorySlug;
  brand_label: string | null;
  short_description: string | null;
  long_description: string | null;
  price_clp: number | null;
  sizes: string[];
  status: ProductStatus;
  published: boolean;
  featured: boolean;
  sort_order: number;
  images: ProductImage[];
  created_at?: string | undefined;
  updated_at?: string | undefined;
}

export interface StoreProductInput {
  slug: string;
  name: string;
  category: ProductCategorySlug;
  brand_label: string | null;
  short_description: string | null;
  long_description: string | null;
  price_clp: number | null;
  sizes: string[];
  status: ProductStatus;
  published: boolean;
  featured: boolean;
  sort_order: number;
  images: ProductImage[];
}
