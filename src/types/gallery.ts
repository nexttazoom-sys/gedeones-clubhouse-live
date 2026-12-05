export type GalleryCategory =
  | "futbol"
  | "basquet"
  | "fit"
  | "arqueros"
  | "sabado-familiar"
  | "general";

export type GalleryFilterValue = "todas" | Exclude<GalleryCategory, "general">;

export type GalleryPhoto = {
  id: string;
  src: string;
  storage_path: string | null;
  alt: string;
  label: string;
  category: GalleryCategory;
  published: boolean;
  sort_order: number;
  created_at: string;
};

export type GalleryPhotoUpdateInput = Partial<{
  alt: string;
  label: string;
  category: GalleryCategory;
  published: boolean;
  sort_order: number;
}>;
