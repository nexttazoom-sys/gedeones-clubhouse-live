import { useMemo } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { AUTO_REFRESH_MS, AUTO_REFRESH_STALE_MS } from "@/config/autoRefresh.config";
import { SOCIAL_CONFIG } from "@/config/social.config";
import { getInstagramFeed } from "@/lib/instagram-feed.functions";
import { clampInstagramLimit, normalizeBeholdFeed } from "@/lib/instagram-feed-parser";
import type { InstagramFeedResponse, InstagramPost } from "@/types/social";

async function fetchConfiguredInstagramFeed(): Promise<InstagramFeedResponse> {
  const nowIso = new Date().toISOString();

  if (SOCIAL_CONFIG.provider === "behold") {
    const feedUrl = SOCIAL_CONFIG.beholdFeedUrl.trim();
    if (!feedUrl) {
      return {
        configured: false,
        profile: null,
        posts: [],
        fetchedAt: nowIso,
        stale: false,
      };
    }

    const res = await fetch(feedUrl, { cache: "no-store" });
    if (!res.ok) throw new Error(`Behold HTTP ${res.status}`);
    const json: unknown = await res.json();
    const { profile, posts } = normalizeBeholdFeed(
      json,
      SOCIAL_CONFIG.includeTypes,
      SOCIAL_CONFIG.galleryMaxItems,
    );
    return {
      configured: true,
      profile,
      posts,
      fetchedAt: nowIso,
      stale: false,
    };
  }

  const response = await getInstagramFeed({
    data: {
      limit: SOCIAL_CONFIG.galleryMaxItems,
      includeTypes: SOCIAL_CONFIG.includeTypes,
    },
  });

  if (response.error && response.posts.length === 0) {
    throw new Error("Instagram feed error");
  }

  return response;
}

/**
 * Hook compartido entre Home y /galeria: una única clave de React Query carga hasta
 * `galleryMaxItems` y recorta localmente a `limit`, evitando peticiones duplicadas.
 */
export function useInstagramFeed(options?: { limit?: number }) {
  const limit = clampInstagramLimit(
    options?.limit ?? SOCIAL_CONFIG.maxItems,
    SOCIAL_CONFIG.galleryMaxItems,
  );

  const query = useQuery({
    queryKey: [
      "gedeones-instagram-feed",
      SOCIAL_CONFIG.provider,
      SOCIAL_CONFIG.beholdFeedUrl,
      SOCIAL_CONFIG.includeTypes.join(","),
    ],
    queryFn: fetchConfiguredInstagramFeed,
    staleTime: AUTO_REFRESH_STALE_MS,
    refetchInterval: AUTO_REFRESH_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    placeholderData: keepPreviousData,
    retry: 1,
    retryDelay: 1500,
  });

  const resolved = useMemo(() => {
    const allPosts: InstagramPost[] = query.data?.posts ?? [];
    const posts = allPosts.slice(0, limit);
    const isFallback = !query.isLoading && allPosts.length === 0;
    return {
      posts,
      allPosts,
      profile: query.data?.profile ?? null,
      configured: query.data?.configured ?? false,
      fetchedAt: query.data?.fetchedAt ?? null,
      isFallback,
    };
  }, [query.data, query.isLoading, limit]);

  return {
    ...resolved,
    isLoading: query.isLoading,
  };
}
