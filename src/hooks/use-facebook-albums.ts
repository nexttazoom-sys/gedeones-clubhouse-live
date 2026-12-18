import type { FacebookAlbum, FacebookAlbumPhoto } from "@/lib/facebook-albums-parser";

/**
 * En modo hosting tradicional PHP/HTML, la galería de Facebook utiliza el widget
 * SociableKIT configurado en `src/config/facebook.config.ts` (sin servidor Node.js).
 */
export function useFacebookAlbums(_enabled = true): {
  albums: FacebookAlbum[];
  isLoading: boolean;
  isFallback: boolean;
  fetchedAt: string | null;
} {
  return {
    albums: [],
    isLoading: false,
    isFallback: true,
    fetchedAt: null,
  };
}

export function useFacebookAlbumPhotos(_albumId: string | null): {
  photos: FacebookAlbumPhoto[];
  isLoading: boolean;
  isFetchingNextPage: boolean;
  hasNextPage: boolean;
  fetchNextPage: () => Promise<unknown>;
  isError: boolean;
} {
  return {
    photos: [],
    isLoading: false,
    isFetchingNextPage: false,
    hasNextPage: false,
    fetchNextPage: async () => undefined,
    isError: false,
  };
}
