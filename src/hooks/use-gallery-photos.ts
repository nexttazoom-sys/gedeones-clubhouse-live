import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchAllAdminGalleryPhotos,
  fetchPublishedGalleryPhotos,
} from "@/lib/gallery-api";

export const GALLERY_QUERY_KEY = ["gallery-photos"] as const;

export function usePublishedGalleryPhotos(enabled = true) {
  return useQuery({
    queryKey: [...GALLERY_QUERY_KEY, "published"],
    queryFn: fetchPublishedGalleryPhotos,
    enabled,
    staleTime: 60 * 1000,
    retry: 0,
  });
}

export function useAdminGalleryPhotos(enabled = true) {
  return useQuery({
    queryKey: [...GALLERY_QUERY_KEY, "admin"],
    queryFn: fetchAllAdminGalleryPhotos,
    enabled,
    staleTime: 60 * 1000,
    retry: 0,
  });
}

export function useInvalidateGallery() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: GALLERY_QUERY_KEY });
}
