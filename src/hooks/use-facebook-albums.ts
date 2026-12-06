import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { FACEBOOK_CONFIG } from "@/config/facebook.config";
import {
  getFacebookAlbumPhotos,
  getFacebookAlbums,
} from "@/lib/facebook-albums.functions";
import type {
  FacebookAlbum,
  FacebookAlbumPhoto,
} from "@/lib/facebook-albums-parser";

const REFRESH_MS = FACEBOOK_CONFIG.refreshMinutes * 60 * 1000;

export function useFacebookAlbums(enabled = true): {
  albums: FacebookAlbum[];
  isLoading: boolean;
  isFallback: boolean;
} {
  const fetchAlbums = useServerFn(getFacebookAlbums);

  const query = useQuery({
    queryKey: ["facebook-albums", FACEBOOK_CONFIG.pageId, FACEBOOK_CONFIG.albumsCount],
    queryFn: () => fetchAlbums({ data: { limit: FACEBOOK_CONFIG.albumsCount } }),
    enabled,
    staleTime: REFRESH_MS,
    refetchInterval: REFRESH_MS,
    refetchOnWindowFocus: true,
    retry: 0,
  });

  const albums = query.data?.albums ?? [];
  const isFallback =
    !query.isLoading &&
    (query.isError ||
      !query.data?.configured ||
      Boolean(query.data?.tokenError) ||
      Boolean(query.data?.error) ||
      albums.length === 0);

  return {
    albums,
    isLoading: query.isLoading,
    isFallback,
  };
}

export function useFacebookAlbumPhotos(albumId: string | null) {
  const fetchPhotos = useServerFn(getFacebookAlbumPhotos);

  const query = useInfiniteQuery({
    queryKey: ["facebook-album-photos", albumId],
    queryFn: ({ pageParam }) =>
      fetchPhotos({
        data: pageParam
          ? { albumId: albumId ?? "", after: pageParam }
          : { albumId: albumId ?? "" },
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: Boolean(albumId),
    staleTime: REFRESH_MS,
    retry: 0,
  });

  const photos: FacebookAlbumPhoto[] =
    query.data?.pages.flatMap((page) => page.photos) ?? [];

  return {
    photos,
    isLoading: query.isLoading,
    isFetchingNextPage: query.isFetchingNextPage,
    hasNextPage: Boolean(query.hasNextPage),
    fetchNextPage: query.fetchNextPage,
    isError:
      query.isError ||
      Boolean(query.data?.pages.some((p) => p.error || p.tokenError || p.notFound)),
  };
}
