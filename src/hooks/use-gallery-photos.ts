import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  fetchAllAdminGalleryPhotos,
  fetchPublishedGalleryPhotos,
} from "@/lib/gallery-api";

export const GALLERY_QUERY_KEY = ["gallery-photos"] as const;

export function usePublishedGalleryPhotos() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: [...GALLERY_QUERY_KEY, "published"],
    queryFn: fetchPublishedGalleryPhotos,
    staleTime: 25 * 1000,
    refetchInterval: 60 * 1000,
    refetchOnWindowFocus: true,
    retry: 1,
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (query.data?.isSeedFallback) return;

    const channel = supabase
      .channel("gallery-photos-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "gallery_photos" },
        () => {
          void queryClient.invalidateQueries({ queryKey: GALLERY_QUERY_KEY });
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [queryClient, query.data?.isSeedFallback]);

  return query;
}

export function useAdminGalleryPhotos(enabled = true) {
  return useQuery({
    queryKey: [...GALLERY_QUERY_KEY, "admin"],
    queryFn: fetchAllAdminGalleryPhotos,
    enabled,
    staleTime: 10 * 1000,
    retry: 0,
  });
}

export function useInvalidateGallery() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: GALLERY_QUERY_KEY });
}
