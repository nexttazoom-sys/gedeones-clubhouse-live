import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { resolveServerCacheTtlMs } from "@/config/autoRefresh.config";
import { SOCIAL_CONFIG } from "@/config/social.config";
import {
  clampInstagramLimit,
  normalizeMetaFeed,
  normalizeMetaProfile,
  sanitizeIncludeTypes,
  type MetaMediaItem,
  type MetaProfilePayload,
} from "@/lib/instagram-feed-parser";
import type { InstagramFeedResponse, InstagramPost, InstagramProfile } from "@/types/social";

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

type StoredToken = {
  id?: number;
  accessToken: string;
  refreshedAt: string;
};

type CachedFeed = {
  profile: InstagramProfile | null;
  allPosts: InstagramPost[];
  fetchedAt: string;
  expiresAt: number;
};

let memoryToken: StoredToken | null = null;
let cachedFeed: CachedFeed | null = null;

function getServiceSupabaseConfig() {
  const url = process.env["SUPABASE_URL"];
  const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!url || !serviceKey) return null;
  return { url: url.replace(/\/$/, ""), serviceKey };
}

function buildSupabaseHeaders(apiKey: string, extra?: Record<string, string>): Record<string, string> {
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
      console.error(`[instagram-feed] Falló la renovación del token (HTTP ${res.status}).`);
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
    throw new Error(`Instagram media HTTP ${mediaRes.status}`);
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

function sliceCachedFeed(
  feed: CachedFeed,
  includeTypes: readonly string[] | undefined,
  limit: number,
  stale: boolean,
): InstagramFeedResponse {
  const allowed = new Set(sanitizeIncludeTypes(includeTypes));
  const posts = feed.allPosts.filter((p) => allowed.has(p.kind)).slice(0, limit);
  return {
    configured: true,
    profile: feed.profile,
    posts,
    fetchedAt: feed.fetchedAt,
    stale,
  };
}

/**
 * Función de servidor oficial (proveedor "meta") para Instagram.
 * Nunca expone el token al cliente ni en logs; cachea la lista completa para Home y /galeria.
 */
export const getInstagramFeed = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => inputSchema.parse(input))
  .handler(async ({ data }): Promise<InstagramFeedResponse> => {
    const limit = clampInstagramLimit(data?.limit, SOCIAL_CONFIG.galleryMaxItems);
    const includeTypes = sanitizeIncludeTypes(data?.includeTypes ?? SOCIAL_CONFIG.includeTypes);
    const now = Date.now();

    if (cachedFeed && now < cachedFeed.expiresAt) {
      return sliceCachedFeed(cachedFeed, includeTypes, limit, false);
    }

    const storedToken = await loadActiveToken();
    if (!storedToken) {
      const edgeResponse = await fetchFromSupabaseEdgeFunction(limit, includeTypes);
      if (edgeResponse && edgeResponse.configured) {
        return edgeResponse;
      }
      return {
        configured: false,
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

      cachedFeed = {
        profile,
        allPosts,
        fetchedAt,
        expiresAt: now + getCacheTtlMs(),
      };

      return sliceCachedFeed(cachedFeed, includeTypes, limit, false);
    } catch {
      console.error("[instagram-feed] No se pudo consultar la API de Instagram.");
      if (cachedFeed) {
        return sliceCachedFeed(cachedFeed, includeTypes, limit, true);
      }
      return {
        configured: true,
        error: true,
        profile: null,
        posts: [],
        fetchedAt: new Date(now).toISOString(),
        stale: true,
      };
    }
  });
