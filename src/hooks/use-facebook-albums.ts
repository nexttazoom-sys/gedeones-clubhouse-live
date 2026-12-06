import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AUTO_REFRESH_MS, AUTO_REFRESH_STALE_MS } from "@/config/autoRefresh.config";
import { FACEBOOK_CONFIG } from "@/config/facebook.config";
import {
  getFacebookAlbumPhotos,
  getFacebookAlbums,
} from "@/lib/facebook-albums.functions";
import type {
  FacebookAlbum,
  FacebookAlbumPhoto,
} from "@/lib/facebook-albums-parser";

export function useFacebookAlbums(enabled = true): {
  albums: FacebookAlbum[];
  isLoading: boolean;
  isFallback: boolean;
  fetchedAt: string | null;
} {
  const fetchAlbums = useServerFn(getFacebookAlbums);

  const query = useQuery({
    queryKey: ["facebook-albums", FACEBOOK_CONFIG.pageId, FACEBOOK_CONFIG.albumsCount],
    queryFn: async () => {
      const res = await fetchAlbums({ data: { limit: FACEBOOK_CONFIG.albumsCount } });
      if (res.error && res.albums.length === 0) {
        throw new Error("Facebook albums error");
      }
      return res;
    },
    enabled,
    staleTime: AUTO_REFRESH_STALE_MS,
    refetchInterval: AUTO_REFRESH_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    placeholderData: keepPreviousData,
    retry: 1,
    retryDelay: 1500,
  });

  const albums = query.data?.albums ?? [];
  const isFallback =
    !query.isLoading &&
    (albums.length === 0 &&
      (query.isError ||
        !query.data?.configured ||
        Boolean(query.data?.tokenError) ||
        Boolean(query.data?.error) ||
        albums.length === 0));

  return {
    albums,
    isLoading: query.isLoading,
    isFallback,
    fetchedAt: query.data?.fetchedAt ?? null,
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
    staleTime: AUTO_REFRESH_STALE_MS,
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
    placeholderData: keepPreviousData,
    retry: 1,
    retryDelay: 1500,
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
