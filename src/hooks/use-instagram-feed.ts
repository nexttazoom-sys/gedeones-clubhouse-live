import { useMemo } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { AUTO_REFRESH_MS, AUTO_REFRESH_STALE_MS } from "@/config/autoRefresh.config";
import { SOCIAL_CONFIG } from "@/config/social.config";
import {
  FRESH_MEDIA_CACHE_MS,
  clampInstagramLimit,
  extractInstagramShortcode,
  isValidNumericMediaId,
  normalizeBeholdFeed,
} from "@/lib/instagram-feed-parser";
import type {
  InstagramFeedResponse,
  InstagramFreshMediaResponse,
  InstagramPost,
} from "@/types/social";

const freshMediaMemoryCache = new Map<
  string,
  { data: InstagramFreshMediaResponse; expiresAt: number }
>();

export async function fetchConfiguredInstagramFeed(): Promise<InstagramFeedResponse> {
  const nowIso = new Date().toISOString();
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

/**
 * Consulta enlaces frescos de una publicación al abrir el visor (caché máx. 2 min),
 * 100% compatible con hosting estático/PHP sin servidor Node.js.
 */
export async function fetchFreshInstagramMedia({
  id,
  force = false,
}: {
  id: string;
  force?: boolean | undefined;
}): Promise<InstagramFreshMediaResponse> {
  const cleanId = id.trim();
  const now = Date.now();
  const fetchedAt = new Date(now).toISOString();

  if (!isValidNumericMediaId(cleanId)) {
    return { found: false, id: cleanId, fetchedAt };
  }

  if (!force) {
    const cached = freshMediaMemoryCache.get(cleanId);
    if (cached && cached.expiresAt > now) return cached.data;
  }

  const feedUrl = SOCIAL_CONFIG.beholdFeedUrl.trim();
  if (!feedUrl) return { found: false, id: cleanId, fetchedAt };

  try {
    const res = await fetch(feedUrl, { cache: "no-store" });
    if (!res.ok) return { found: true, id: cleanId, fetchedAt, error: true };
    const json: unknown = await res.json();
    const { posts } = normalizeBeholdFeed(
      json,
      ["reel", "carousel", "image"],
      SOCIAL_CONFIG.galleryMaxItems,
    );
    const post = posts.find((p) => p.id === cleanId);
    if (!post) return { found: false, id: cleanId, fetchedAt };

    const response: InstagramFreshMediaResponse = {
      found: true,
      id: post.id,
      shortcode: post.shortcode ?? extractInstagramShortcode(post.permalink)?.shortcode,
      permalink: post.permalink,
      thumbnail: post.thumbnail,
      videoUrl: post.videoUrl,
      slides: post.slides,
      fetchedAt,
    };
    freshMediaMemoryCache.set(cleanId, { data: response, expiresAt: now + FRESH_MEDIA_CACHE_MS });
    return response;
  } catch {
    return { found: true, id: cleanId, fetchedAt, error: true };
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
