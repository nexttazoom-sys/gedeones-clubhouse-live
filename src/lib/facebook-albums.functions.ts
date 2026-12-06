import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { resolveServerCacheTtlMs } from "@/config/autoRefresh.config";
import { FACEBOOK_CONFIG } from "@/config/facebook.config";
import {
  clampAlbumsLimit,
  isMetaAuthError,
  isValidNumericAlbumId,
  isValidPagingCursor,
  normalizeFacebookAlbums,
  normalizeFacebookPhotos,
  type FacebookAlbum,
  type FacebookAlbumPhoto,
  type FacebookAlbumPhotosResponse,
  type FacebookAlbumsResponse,
  type RawGraphAlbum,
  type RawGraphPhoto,
} from "./facebook-albums-parser";

const GRAPH_BASE = "https://graph.facebook.com";
const MAX_STALE_CACHE_MS = 60 * 60 * 1000;

function getCacheTtlMs(): number {
  return resolveServerCacheTtlMs(process.env["CACHE_TTL_SECONDS"]);
}

function isStaleUsable(lastSuccessAtMs: number, nowMs: number): boolean {
  return Number.isFinite(lastSuccessAtMs) && nowMs - lastSuccessAtMs < MAX_STALE_CACHE_MS;
}

type AlbumsCache = {
  allValidAlbums: FacebookAlbum[];
  validAlbumIds: Set<string>;
  fetchedAt: string;
  lastSuccessAtMs: number;
  expiresAt: number;
};

type PhotosCacheEntry = {
  photos: FacebookAlbumPhoto[];
  nextCursor: string | null;
  fetchedAt: string;
  lastSuccessAtMs: number;
  expiresAt: number;
};

let albumsCache: AlbumsCache | null = null;
const photosCache = new Map<string, PhotosCacheEntry>();
let lastFetchAtIso: string | null = null;
let lastTokenError = false;

function getFacebookSecrets(): { pageId: string; token: string } | null {
  const token = (process.env["FACEBOOK_PAGE_ACCESS_TOKEN"] ?? "").trim();
  const pageId = (process.env["FACEBOOK_PAGE_ID"] ?? FACEBOOK_CONFIG.pageId).trim();
  if (!token || !isValidNumericAlbumId(pageId)) return null;
  return { pageId, token };
}

function getEdgeFunctionUrl(): { url: string; key: string } | null {
  const base = (process.env["SUPABASE_URL"] || import.meta.env["VITE_SUPABASE_URL"] || "").replace(
    /\/+$/,
    "",
  );
  const key = (
    process.env["SUPABASE_PUBLISHABLE_KEY"] ||
    import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ||
    ""
  ).trim();
  if (!base || !key) return null;
  return { url: `${base}/functions/v1/facebook-albums`, key };
}

async function fetchEdgeFunction<T>(params: URLSearchParams): Promise<T | null> {
  const edge = getEdgeFunctionUrl();
  if (!edge) return null;
  try {
    const res = await fetch(`${edge.url}?${params.toString()}`, {
      headers: {
        apikey: edge.key,
        Accept: "application/json",
      },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as T;
    return data;
  } catch {
    return null;
  }
}

async function fetchAlbumsDirectly(
  pageId: string,
  token: string,
): Promise<{ ok: true; entry: AlbumsCache } | { ok: false; tokenError: boolean }> {
  const fields =
    "id,name,description,created_time,updated_time,count,type,link,cover_photo{id,picture,images}";
  const url = `${GRAPH_BASE}/${FACEBOOK_CONFIG.graphVersion}/${encodeURIComponent(pageId)}/albums?fields=${encodeURIComponent(fields)}&limit=25`;

  try {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const body = (await res.json().catch(() => ({}))) as {
      data?: RawGraphAlbum[];
    };

    if (!res.ok) {
      const auth = isMetaAuthError(res.status, body);
      console.error(
        `[facebook-albums] Graph API status=${res.status} code=${auth.code ?? "unknown"}`,
      );
      return { ok: false, tokenError: auth.isAuthError };
    }

    const allValidAlbums = normalizeFacebookAlbums(Array.isArray(body.data) ? body.data : [], 12);
    const now = Date.now();
    const entry: AlbumsCache = {
      allValidAlbums,
      validAlbumIds: new Set(allValidAlbums.map((a) => a.id)),
      fetchedAt: new Date(now).toISOString(),
      lastSuccessAtMs: now,
      expiresAt: now + getCacheTtlMs(),
    };
    albumsCache = entry;
    lastTokenError = false;
    return { ok: true, entry };
  } catch {
    console.error("[facebook-albums] Error de red consultando Meta Graph API.");
    return { ok: false, tokenError: false };
  }
}

const albumsInputSchema = z
  .object({
    limit: z.number().int().min(1).max(12).optional(),
  })
  .optional();

export const getFacebookAlbums = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => albumsInputSchema.parse(input))
  .handler(async ({ data }): Promise<FacebookAlbumsResponse> => {
    const limit = clampAlbumsLimit(data?.limit, FACEBOOK_CONFIG.albumsCount);
    const now = Date.now();
    const nowIso = new Date(now).toISOString();
    lastFetchAtIso = nowIso;
    const secrets = getFacebookSecrets();

    if (secrets) {
      if (albumsCache && albumsCache.expiresAt > now) {
        return {
          configured: true,
          albums: albumsCache.allValidAlbums.slice(0, limit),
          fetchedAt: albumsCache.fetchedAt,
        };
      }
      const fetched = await fetchAlbumsDirectly(secrets.pageId, secrets.token);
      if (fetched.ok) {
        return {
          configured: true,
          albums: fetched.entry.allValidAlbums.slice(0, limit),
          fetchedAt: fetched.entry.fetchedAt,
        };
      }
      lastTokenError = fetched.tokenError;
      if (!fetched.tokenError && albumsCache && isStaleUsable(albumsCache.lastSuccessAtMs, now)) {
        return {
          configured: true,
          stale: true,
          albums: albumsCache.allValidAlbums.slice(0, limit),
          fetchedAt: albumsCache.fetchedAt,
        };
      }
      return fetched.tokenError
        ? { configured: true, tokenError: true, albums: [], fetchedAt: nowIso }
        : { configured: true, error: true, albums: [], fetchedAt: nowIso };
    }

    // Fallback: consultar la Edge Function `facebook-albums` si el token está cargado en Supabase Edge Secrets
    const params = new URLSearchParams({ mode: "albums", limit: String(limit) });
    const fromEdge = await fetchEdgeFunction<FacebookAlbumsResponse>(params);
    if (fromEdge) return { ...fromEdge, fetchedAt: fromEdge.fetchedAt ?? nowIso };

    return { configured: false, albums: [], fetchedAt: nowIso };
  });

const photosInputSchema = z.object({
  albumId: z.string(),
  after: z.string().optional(),
});

export const getFacebookAlbumPhotos = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => photosInputSchema.parse(input))
  .handler(async ({ data }): Promise<FacebookAlbumPhotosResponse> => {
    const albumId = data.albumId.trim();
    const after = (data.after ?? "").trim();

    if (!isValidNumericAlbumId(albumId)) {
      return { configured: true, notFound: true, photos: [], nextCursor: null };
    }
    if (after && !isValidPagingCursor(after)) {
      return { configured: true, error: true, photos: [], nextCursor: null };
    }

    const secrets = getFacebookSecrets();

    if (secrets) {
      if (!albumsCache || albumsCache.expiresAt <= Date.now()) {
        const refreshed = await fetchAlbumsDirectly(secrets.pageId, secrets.token);
        if (!refreshed.ok && !albumsCache) {
          return refreshed.tokenError
            ? { configured: true, tokenError: true, photos: [], nextCursor: null }
            : { configured: true, error: true, photos: [], nextCursor: null };
        }
      }

      if (!albumsCache?.validAlbumIds.has(albumId)) {
        return { configured: true, notFound: true, photos: [], nextCursor: null };
      }

      const cacheKey = `${albumId}:${after}`;
      const cached = photosCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        return {
          configured: true,
          photos: cached.photos,
          nextCursor: cached.nextCursor,
          fetchedAt: cached.fetchedAt,
        };
      }

      const fields = "id,name,created_time,images,width,height";
      const url = `${GRAPH_BASE}/${FACEBOOK_CONFIG.graphVersion}/${encodeURIComponent(albumId)}/photos?fields=${encodeURIComponent(fields)}&limit=${FACEBOOK_CONFIG.photosPerPage}${after ? `&after=${encodeURIComponent(after)}` : ""}`;

      try {
        const res = await fetch(url, {
          headers: { Authorization: `Bearer ${secrets.token}` },
        });
        const body = (await res.json().catch(() => ({}))) as {
          data?: RawGraphPhoto[];
          paging?: { cursors?: { after?: string }; next?: string };
        };

        if (!res.ok) {
          const auth = isMetaAuthError(res.status, body);
          console.error(
            `[facebook-albums] Photos status=${res.status} code=${auth.code ?? "unknown"}`,
          );
          if (!auth.isAuthError && cached && isStaleUsable(cached.lastSuccessAtMs, Date.now())) {
            return {
              configured: true,
              stale: true,
              photos: cached.photos,
              nextCursor: cached.nextCursor,
            };
          }
          return auth.isAuthError
            ? { configured: true, tokenError: true, photos: [], nextCursor: null }
            : { configured: true, error: true, photos: [], nextCursor: null };
        }

        const photos = normalizeFacebookPhotos(Array.isArray(body.data) ? body.data : []);
        const nextCursor =
          body.paging?.next && body.paging?.cursors?.after ? body.paging.cursors.after : null;
        const now = Date.now();
        const fetchedAt = new Date(now).toISOString();
        photosCache.set(cacheKey, {
          photos,
          nextCursor,
          fetchedAt,
          lastSuccessAtMs: now,
          expiresAt: now + getCacheTtlMs(),
        });
        return { configured: true, photos, nextCursor, fetchedAt };
      } catch {
        if (cached && isStaleUsable(cached.lastSuccessAtMs, Date.now())) {
          return {
            configured: true,
            stale: true,
            photos: cached.photos,
            nextCursor: cached.nextCursor,
          };
        }
        return { configured: true, error: true, photos: [], nextCursor: null };
      }
    }

    const params = new URLSearchParams({ mode: "photos", albumId });
    if (after) params.set("after", after);
    const fromEdge = await fetchEdgeFunction<FacebookAlbumPhotosResponse>(params);
    if (fromEdge) return fromEdge;

    return { configured: false, photos: [], nextCursor: null };
  });

export type FacebookAlbumsHealthResponse = {
  configured: boolean;
  provider: string;
  tokenStatus: "ok" | "invalid" | "unconfigured";
  lastFetchAt: string | null;
  lastSuccessAt: string | null;
  stale: boolean;
  albumsCount: number;
  newestAlbumTime: string | null;
};

/** Metadatos públicos de salud del feed de Facebook (sin tokens ni datos personales). */
export const getFacebookAlbumsHealth = createServerFn({ method: "GET" }).handler(
  async (): Promise<FacebookAlbumsHealthResponse> => {
    const secrets = getFacebookSecrets();
    const configured = Boolean(
      secrets || (FACEBOOK_CONFIG.provider === "sociablekit" && FACEBOOK_CONFIG.sociablekitEmbedUrl),
    );
    const tokenStatus = secrets
      ? lastTokenError
        ? "invalid"
        : "ok"
      : configured
        ? "ok"
        : "unconfigured";

    return {
      configured,
      provider: secrets ? "meta" : FACEBOOK_CONFIG.provider,
      tokenStatus,
      lastFetchAt: lastFetchAtIso,
      lastSuccessAt: albumsCache ? new Date(albumsCache.lastSuccessAtMs).toISOString() : null,
      stale: Boolean(albumsCache && Date.now() >= albumsCache.expiresAt),
      albumsCount: albumsCache?.allValidAlbums.length ?? 0,
      newestAlbumTime: albumsCache?.allValidAlbums[0]?.createdTime ?? null,
    };
  },
);
