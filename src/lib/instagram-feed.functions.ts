import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { resolveServerCacheTtlMs } from "@/config/autoRefresh.config";
import { SOCIAL_CONFIG } from "@/config/social.config";
import {
  FRESH_MEDIA_CACHE_MS,
  MAX_STALE_CACHE_MS,
  clampInstagramLimit,
  evaluateTokenStatus,
  extractInstagramShortcode,
  isStaleCacheUsable,
  isValidNumericMediaId,
  normalizeBeholdFeed,
  normalizeMetaFeed,
  normalizeMetaMediaItem,
  normalizeMetaProfile,
  sanitizeIncludeTypes,
  type MetaMediaItem,
  type MetaProfilePayload,
} from "@/lib/instagram-feed-parser";
import type {
  InstagramFeedResponse,
  InstagramFreshMediaResponse,
  InstagramHealthResponse,
  InstagramPost,
  InstagramProfile,
  InstagramTokenStatus,
} from "@/types/social";

const GRAPH_BASE = "https://graph.instagram.com";
const GRAPH_VERSION = "v21.0";
const REFRESH_THRESHOLD_MS = 30 * 24 * 60 * 60 * 1000;

function getCacheTtlMs(): number {
  return resolveServerCacheTtlMs(process.env["CACHE_TTL_SECONDS"]);
}

const inputSchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(SOCIAL_CONFIG.galleryMaxItems).optional(),
    includeTypes: z.array(z.enum(["reel", "carousel", "image"])).optional(),
  })
  .optional();

const freshMediaInputSchema = z.object({
  id: z.string(),
  force: z.boolean().optional(),
});

type StoredToken = {
  id?: number;
  accessToken: string;
  refreshedAt: string;
};

type CachedFeed = {
  profile: InstagramProfile | null;
  allPosts: InstagramPost[];
  validPostIds: Set<string>;
  fetchedAt: string;
  lastSuccessAtMs: number;
  expiresAt: number;
};

type FreshMediaCacheEntry = {
  data: InstagramFreshMediaResponse;
  expiresAt: number;
};

let memoryToken: StoredToken | null = null;
let cachedFeed: CachedFeed | null = null;
const freshMediaCache = new Map<string, FreshMediaCacheEntry>();
let lastFetchAtIso: string | null = null;
let lastTokenStatus: InstagramTokenStatus = "unconfigured";

function getServiceSupabaseConfig() {
  const url = process.env["SUPABASE_URL"];
  const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!url || !serviceKey) return null;
  return { url: url.replace(/\/$/, ""), serviceKey };
}

function buildSupabaseHeaders(
  apiKey: string,
  extra?: Record<string, string>,
): Record<string, string> {
  const headers: Record<string, string> = { apikey: apiKey, ...extra };
  if (!apiKey.startsWith("sb_publishable_") && !apiKey.startsWith("sb_secret_")) {
    headers["Authorization"] = `Bearer ${apiKey}`;
  }
  return headers;
}

async function fetchFromSupabaseEdgeFunction(
  limit: number,
  includeTypes: readonly string[],
): Promise<InstagramFeedResponse | null> {
  const url = process.env["SUPABASE_URL"]?.replace(/\/$/, "");
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!url || !key) return null;
  try {
    const fnUrl = new URL(`${url}/functions/v1/instagram-feed`);
    fnUrl.searchParams.set("limit", String(limit));
    fnUrl.searchParams.set("includeTypes", includeTypes.join(","));
    const res = await fetch(fnUrl.toString(), {
      headers: buildSupabaseHeaders(key),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as InstagramFeedResponse;
    if (data && typeof data.configured === "boolean" && Array.isArray(data.posts)) {
      return data;
    }
    return null;
  } catch {
    return null;
  }
}

async function readTokenFromTable(): Promise<StoredToken | null> {
  const sb = getServiceSupabaseConfig();
  if (!sb) return null;
  try {
    const res = await fetch(
      `${sb.url}/rest/v1/instagram_token?select=id,access_token,refreshed_at&limit=1`,
      {
        headers: buildSupabaseHeaders(sb.serviceKey),
      },
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{
      id?: number;
      access_token?: string;
      refreshed_at?: string;
    }>;
    const row = rows[0];
    if (!row?.access_token) return null;
    const token: StoredToken = {
      accessToken: row.access_token,
      refreshedAt: row.refreshed_at ?? new Date().toISOString(),
    };
    if (typeof row.id === "number") token.id = row.id;
    return token;
  } catch {
    return null;
  }
}

async function saveTokenToTable(token: StoredToken): Promise<void> {
  const sb = getServiceSupabaseConfig();
  if (!sb) return;
  try {
    if (typeof token.id === "number") {
      await fetch(`${sb.url}/rest/v1/instagram_token?id=eq.${token.id}`, {
        method: "PATCH",
        headers: buildSupabaseHeaders(sb.serviceKey, {
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        }),
        body: JSON.stringify({
          access_token: token.accessToken,
          refreshed_at: token.refreshedAt,
        }),
      });
    } else {
      await fetch(`${sb.url}/rest/v1/instagram_token`, {
        method: "POST",
        headers: buildSupabaseHeaders(sb.serviceKey, {
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        }),
        body: JSON.stringify({
          access_token: token.accessToken,
          refreshed_at: token.refreshedAt,
        }),
      });
    }
  } catch {
    console.error("[instagram-feed] No se pudo persistir el token renovado en instagram_token.");
  }
}

async function loadActiveToken(): Promise<StoredToken | null> {
  const fromDb = await readTokenFromTable();
  if (fromDb) {
    memoryToken = fromDb;
    return fromDb;
  }

  if (memoryToken) return memoryToken;

  const envToken = process.env["INSTAGRAM_ACCESS_TOKEN"]?.trim();
  if (!envToken) return null;

  const seeded: StoredToken = {
    accessToken: envToken,
    refreshedAt: new Date().toISOString(),
  };
  memoryToken = seeded;
  await saveTokenToTable(seeded);
  return seeded;
}

async function maybeRefreshToken(token: StoredToken): Promise<StoredToken> {
  const refreshedTs = Date.parse(token.refreshedAt);
  if (Number.isNaN(refreshedTs) || Date.now() - refreshedTs < REFRESH_THRESHOLD_MS) {
    return token;
  }

  try {
    const refreshUrl = new URL(`${GRAPH_BASE}/refresh_access_token`);
    refreshUrl.searchParams.set("grant_type", "ig_refresh_token");
    refreshUrl.searchParams.set("access_token", token.accessToken);

    const res = await fetch(refreshUrl.toString());
    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as { error?: { code?: number } };
      console.error(
        `[instagram-feed] Falló la renovación del token status=${res.status} code=${errBody.error?.code ?? "unknown"}`,
      );
      return token;
    }

    const body = (await res.json()) as { access_token?: string };
    if (!body.access_token) {
      console.error("[instagram-feed] Respuesta de renovación sin access_token.");
      return token;
    }

    const updated: StoredToken = {
      ...token,
      accessToken: body.access_token,
      refreshedAt: new Date().toISOString(),
    };
    memoryToken = updated;
    await saveTokenToTable(updated);
    return updated;
  } catch {
    console.error("[instagram-feed] Error de red al intentar renovar el token de Instagram.");
    return token;
  }
}

class MetaApiError extends Error {
  status: number;
  code: number | null;
  constructor(status: number, code: number | null) {
    super(`Instagram API HTTP ${status}`);
    this.status = status;
    this.code = code;
  }
}

async function fetchMetaFeed(accessToken: string): Promise<{
  profile: InstagramProfile | null;
  allPosts: InstagramPost[];
}> {
  const profileUrl = new URL(`${GRAPH_BASE}/${GRAPH_VERSION}/me`);
  profileUrl.searchParams.set("fields", "username,followers_count,profile_picture_url");
  profileUrl.searchParams.set("access_token", accessToken);

  const mediaUrl = new URL(`${GRAPH_BASE}/${GRAPH_VERSION}/me/media`);
  mediaUrl.searchParams.set(
    "fields",
    "id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,children{media_type,media_url,thumbnail_url}",
  );
  mediaUrl.searchParams.set("limit", String(SOCIAL_CONFIG.galleryMaxItems));
  mediaUrl.searchParams.set("access_token", accessToken);

  const [profileRes, mediaRes] = await Promise.all([
    fetch(profileUrl.toString()),
    fetch(mediaUrl.toString()),
  ]);

  if (!mediaRes.ok) {
    const errBody = (await mediaRes.json().catch(() => ({}))) as { error?: { code?: number } };
    throw new MetaApiError(mediaRes.status, errBody.error?.code ?? null);
  }

  const profileJson = profileRes.ok
    ? ((await profileRes.json()) as MetaProfilePayload)
    : null;
  const mediaJson = (await mediaRes.json()) as { data?: MetaMediaItem[] };

  const profile = normalizeMetaProfile(profileJson);
  const allPosts = normalizeMetaFeed(
    mediaJson.data ?? [],
    ["reel", "carousel", "image"],
    SOCIAL_CONFIG.galleryMaxItems,
  );

  return { profile, allPosts };
}

async function fetchBeholdFeedServer(): Promise<{
  profile: InstagramProfile | null;
  allPosts: InstagramPost[];
}> {
  const feedUrl = SOCIAL_CONFIG.beholdFeedUrl.trim();
  if (!feedUrl) return { profile: null, allPosts: [] };
  const res = await fetch(feedUrl, { cache: "no-store" });
  if (!res.ok) throw new MetaApiError(res.status, null);
  const json: unknown = await res.json();
  const { profile, posts } = normalizeBeholdFeed(
    json,
    ["reel", "carousel", "image"],
    SOCIAL_CONFIG.galleryMaxItems,
  );
  return { profile, allPosts: posts };
}

function sliceCachedFeed(
  feed: CachedFeed,
  includeTypes: readonly string[] | undefined,
  limit: number,
  stale: boolean,
  tokenStatus: InstagramTokenStatus,
): InstagramFeedResponse {
  const allowed = new Set(sanitizeIncludeTypes(includeTypes));
  const posts = feed.allPosts.filter((p) => allowed.has(p.kind)).slice(0, limit);
  return {
    configured: true,
    profile: feed.profile,
    posts,
    fetchedAt: feed.fetchedAt,
    stale,
    tokenStatus,
  };
}

/**
 * Función de servidor oficial (instagram-feed):
 * - Caché en memoria < 5 min (240 s por defecto vía CACHE_TTL_SECONDS).
 * - Nunca sirve caché obsoleta indefinidamente (máximo 60 min desde el último éxito).
 * - Nunca expone tokens al cliente ni en logs.
 */
export const getInstagramFeed = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => inputSchema.parse(input))
  .handler(async ({ data }): Promise<InstagramFeedResponse> => {
    const limit = clampInstagramLimit(data?.limit, SOCIAL_CONFIG.galleryMaxItems);
    const includeTypes = sanitizeIncludeTypes(data?.includeTypes ?? SOCIAL_CONFIG.includeTypes);
    const now = Date.now();
    lastFetchAtIso = new Date(now).toISOString();

    if (cachedFeed && now < cachedFeed.expiresAt) {
      return sliceCachedFeed(cachedFeed, includeTypes, limit, false, lastTokenStatus);
    }

    const storedToken = await loadActiveToken();
    if (!storedToken) {
      // 1) Si el token está cargado en Supabase Edge Secrets, consultar la Edge Function oficial
      const edgeResponse = await fetchFromSupabaseEdgeFunction(limit, includeTypes);
      if (edgeResponse && edgeResponse.configured) {
        return edgeResponse;
      }

      // 2) Respaldo temporal con Behold mientras no exista INSTAGRAM_ACCESS_TOKEN en Secrets
      if (SOCIAL_CONFIG.beholdFeedUrl.trim()) {
        try {
          const { profile, allPosts } = await fetchBeholdFeedServer();
          const fetchedAt = new Date(now).toISOString();
          lastTokenStatus = SOCIAL_CONFIG.provider === "meta" ? "unconfigured" : "ok";
          cachedFeed = {
            profile,
            allPosts,
            validPostIds: new Set(allPosts.map((p) => p.id)),
            fetchedAt,
            lastSuccessAtMs: now,
            expiresAt: now + getCacheTtlMs(),
          };
          return sliceCachedFeed(cachedFeed, includeTypes, limit, false, lastTokenStatus);
        } catch (err) {
          const status = err instanceof MetaApiError ? err.status : "network";
          console.error(`[instagram-feed] Error al consultar respaldo Behold status=${status}`);
          if (cachedFeed && isStaleCacheUsable(cachedFeed.lastSuccessAtMs, now, MAX_STALE_CACHE_MS)) {
            return sliceCachedFeed(cachedFeed, includeTypes, limit, true, lastTokenStatus);
          }
        }
      }

      lastTokenStatus = "unconfigured";
      return {
        configured: false,
        tokenStatus: "unconfigured",
        profile: null,
        posts: [],
        fetchedAt: new Date(now).toISOString(),
        stale: false,
      };
    }

    try {
      const activeToken = await maybeRefreshToken(storedToken);
      const { profile, allPosts } = await fetchMetaFeed(activeToken.accessToken);
      const fetchedAt = new Date(now).toISOString();
      lastTokenStatus = evaluateTokenStatus({
        hasToken: true,
        refreshedAt: activeToken.refreshedAt,
        nowMs: now,
      });

      cachedFeed = {
        profile,
        allPosts,
        validPostIds: new Set(allPosts.map((p) => p.id)),
        fetchedAt,
        lastSuccessAtMs: now,
        expiresAt: now + getCacheTtlMs(),
      };

      return sliceCachedFeed(cachedFeed, includeTypes, limit, false, lastTokenStatus);
    } catch (err) {
      const status = err instanceof MetaApiError ? err.status : null;
      const code = err instanceof MetaApiError ? err.code : null;
      console.error(
        `[instagram-feed] Error al consultar Meta status=${status ?? "network"} code=${code ?? "unknown"}`,
      );

      lastTokenStatus = evaluateTokenStatus({
        hasToken: true,
        refreshedAt: storedToken.refreshedAt,
        lastErrorStatus: status,
        lastErrorCode: code,
        nowMs: now,
      });

      const tokenError = lastTokenStatus === "invalid";

      if (
        !tokenError &&
        cachedFeed &&
        isStaleCacheUsable(cachedFeed.lastSuccessAtMs, now, MAX_STALE_CACHE_MS)
      ) {
        return sliceCachedFeed(cachedFeed, includeTypes, limit, true, lastTokenStatus);
      }

      return {
        configured: true,
        error: true,
        tokenError,
        tokenStatus: lastTokenStatus,
        profile: null,
        posts: [],
        fetchedAt: new Date(now).toISOString(),
        stale: false,
      };
    }
  });

/**
 * Modo `media`: devuelve enlaces frescos de una publicación al abrir el visor.
 * Valida `id` numérico y pertenencia a la lista cacheada del perfil; caché máx. 2 min.
 */
export const getInstagramFreshMedia = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => freshMediaInputSchema.parse(input))
  .handler(async ({ data }): Promise<InstagramFreshMediaResponse> => {
    const id = data.id.trim();
    const now = Date.now();
    const fetchedAt = new Date(now).toISOString();

    if (!isValidNumericMediaId(id)) {
      return { found: false, id, fetchedAt };
    }

    if (!data.force) {
      const cachedItem = freshMediaCache.get(id);
      if (cachedItem && cachedItem.expiresAt > now) {
        return cachedItem.data;
      }
    }

    const storedToken = await loadActiveToken();

    // Asegura tener la lista de ids válidos del perfil antes de consultar
    if (!cachedFeed || cachedFeed.expiresAt <= now) {
      try {
        if (storedToken) {
          const activeToken = await maybeRefreshToken(storedToken);
          const { profile, allPosts } = await fetchMetaFeed(activeToken.accessToken);
          cachedFeed = {
            profile,
            allPosts,
            validPostIds: new Set(allPosts.map((p) => p.id)),
            fetchedAt,
            lastSuccessAtMs: now,
            expiresAt: now + getCacheTtlMs(),
          };
        } else if (SOCIAL_CONFIG.beholdFeedUrl.trim()) {
          const { profile, allPosts } = await fetchBeholdFeedServer();
          cachedFeed = {
            profile,
            allPosts,
            validPostIds: new Set(allPosts.map((p) => p.id)),
            fetchedAt,
            lastSuccessAtMs: now,
            expiresAt: now + getCacheTtlMs(),
          };
        }
      } catch {
        // Si falla la recarga, aún verificamos contra la caché existente si existe
      }
    }

    if (!cachedFeed?.validPostIds.has(id)) {
      return { found: false, id, fetchedAt };
    }

    if (storedToken) {
      try {
        const activeToken = await maybeRefreshToken(storedToken);
        const itemUrl = new URL(`${GRAPH_BASE}/${GRAPH_VERSION}/${encodeURIComponent(id)}`);
        itemUrl.searchParams.set(
          "fields",
          "id,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,children{media_type,media_url,thumbnail_url}",
        );
        itemUrl.searchParams.set("access_token", activeToken.accessToken);

        const res = await fetch(itemUrl.toString());
        if (!res.ok) {
          const errBody = (await res.json().catch(() => ({}))) as { error?: { code?: number } };
          console.error(
            `[instagram-feed] Fresh media error status=${res.status} code=${errBody.error?.code ?? "unknown"}`,
          );
          return { found: true, id, fetchedAt, error: true };
        }

        const raw = (await res.json()) as MetaMediaItem;
        const normalized = normalizeMetaMediaItem({
          ...raw,
          timestamp: raw.timestamp ?? cachedFeed.allPosts.find((p) => p.id === id)?.timestamp,
        });

        if (!normalized) {
          return { found: true, id, fetchedAt, error: true };
        }

        const response: InstagramFreshMediaResponse = {
          found: true,
          id: normalized.id,
          shortcode: normalized.shortcode ?? extractInstagramShortcode(normalized.permalink)?.shortcode,
          permalink: normalized.permalink,
          thumbnail: normalized.thumbnail,
          videoUrl: normalized.videoUrl,
          slides: normalized.slides,
          fetchedAt,
        };
        freshMediaCache.set(id, { data: response, expiresAt: now + FRESH_MEDIA_CACHE_MS });
        return response;
      } catch {
        return { found: true, id, fetchedAt, error: true };
      }
    }

    // Proveedor Behold: consulta fresca (sin caché navegador) y devuelve el ítem validado
    try {
      const { allPosts } = await fetchBeholdFeedServer();
      const post = allPosts.find((p) => p.id === id) ?? cachedFeed.allPosts.find((p) => p.id === id);
      if (!post) return { found: false, id, fetchedAt };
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
      freshMediaCache.set(id, { data: response, expiresAt: now + FRESH_MEDIA_CACHE_MS });
      return response;
    } catch {
      return { found: true, id, fetchedAt, error: true };
    }
  });

/**
 * Modo `health`: metadatos públicos de diagnóstico del feed (sin tokens ni datos personales).
 */
export const getInstagramFeedHealth = createServerFn({ method: "GET" }).handler(
  async (): Promise<InstagramHealthResponse> => {
    const storedToken = await loadActiveToken();
    const hasBeholdFallback = Boolean(SOCIAL_CONFIG.beholdFeedUrl.trim());
    const provider = storedToken ? "meta" : hasBeholdFallback ? "behold" : SOCIAL_CONFIG.provider;
    const configured = Boolean(storedToken || hasBeholdFallback);

    const tokenStatus: InstagramTokenStatus = storedToken
      ? lastTokenStatus === "invalid" || lastTokenStatus === "rate_limited"
        ? lastTokenStatus
        : evaluateTokenStatus({
            hasToken: true,
            refreshedAt: storedToken.refreshedAt,
          })
      : SOCIAL_CONFIG.provider === "meta"
        ? "unconfigured"
        : configured
          ? "ok"
          : "unconfigured";

    const newest = cachedFeed?.allPosts[0] ?? null;
    const stale = Boolean(cachedFeed && Date.now() >= cachedFeed.expiresAt);

    return {
      configured,
      provider,
      tokenStatus,
      tokenRefreshedAt: storedToken?.refreshedAt ?? null,
      lastFetchAt: lastFetchAtIso,
      lastSuccessAt: cachedFeed ? new Date(cachedFeed.lastSuccessAtMs).toISOString() : null,
      stale,
      postsCount: cachedFeed?.allPosts.length ?? 0,
      newestTimestamp: newest?.timestamp ?? null,
      newestPermalink: newest?.permalink ?? null,
      newestHasMedia: Boolean(
        newest &&
          (newest.kind === "reel"
            ? Boolean(newest.videoUrl)
            : newest.kind === "carousel"
              ? Boolean(newest.slides?.length)
              : Boolean(newest.thumbnail)),
      ),
      newestKind: newest?.kind ?? null,
    };
  },
);
