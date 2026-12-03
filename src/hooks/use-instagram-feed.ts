import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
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

    try {
      const res = await fetch(feedUrl);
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
    } catch {
      return {
        configured: true,
        error: true,
        profile: null,
        posts: [],
        fetchedAt: nowIso,
        stale: true,
      };
    }
  }

  try {
    return await getInstagramFeed({
      data: {
        limit: SOCIAL_CONFIG.galleryMaxItems,
        includeTypes: SOCIAL_CONFIG.includeTypes,
      },
    });
  } catch {
    return {
      configured: false,
      profile: null,
      posts: [],
      fetchedAt: nowIso,
      stale: true,
    };
  }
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
  const refreshMs = SOCIAL_CONFIG.refreshMinutes * 60 * 1000;

  const query = useQuery({
    queryKey: [
      "gedeones-instagram-feed",
      SOCIAL_CONFIG.provider,
      SOCIAL_CONFIG.beholdFeedUrl,
      SOCIAL_CONFIG.includeTypes.join(","),
    ],
    queryFn: fetchConfiguredInstagramFeed,
    staleTime: refreshMs,
    refetchInterval: refreshMs,
    refetchOnWindowFocus: true,
    retry: 1,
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
      isFallback,
    };
  }, [query.data, query.isLoading, limit]);

  return {
    ...resolved,
    isLoading: query.isLoading,
  };
}
