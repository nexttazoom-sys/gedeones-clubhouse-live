const GRAPH_BASE = "https://graph.facebook.com";
const GRAPH_VERSION = "v27.0";
const DEFAULT_PAGE_ID = "100057615362219";
const DEFAULT_LIMIT = 4;
const PHOTOS_PER_PAGE = 24;
const DEFAULT_CACHE_TTL_SECONDS = 240;
const MAX_STALE_CACHE_MS = 60 * 60 * 1000;

function isStaleUsable(lastSuccessAtMs: number, nowMs: number): boolean {
  return Number.isFinite(lastSuccessAtMs) && nowMs - lastSuccessAtMs < MAX_STALE_CACHE_MS;
}

function getCacheTtlMs(): number {
  const raw = Number(Deno.env.get("CACHE_TTL_SECONDS"));
  const seconds =
    Number.isFinite(raw) && raw >= 10 && raw <= 3600 ? Math.trunc(raw) : DEFAULT_CACHE_TTL_SECONDS;
  return seconds * 1000;
}

const DEFAULT_ALLOWED_ORIGINS = [
  "https://gedeones-clubhouse-live.lovable.app",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
];

const EXCLUDED_ALBUM_TYPES = new Set(["profile", "cover", "wall", "mobile", "app"]);
const EXCLUDED_ALBUM_NAMES = new Set([
  "fotos de perfil",
  "profile pictures",
  "fotos de portada",
  "cover photos",
  "fotos de la biografía",
  "fotos de la biografia",
  "timeline photos",
  "subidas desde el celular",
  "subidas con el celular",
  "subidas desde el móvil",
  "subidas desde el movil",
  "mobile uploads",
  "instagram photos",
  "fotos de instagram",
]);

const NUMERIC_ID_REGEX = /^\d{5,30}$/;
const SAFE_CURSOR_REGEX = /^[A-Za-z0-9._=-]{1,256}$/;

type RawGraphImage = { source?: string; width?: number; height?: number };
type RawGraphAlbum = {
  id?: string;
  name?: string;
  description?: string;
  created_time?: string;
  updated_time?: string;
  count?: number;
  type?: string;
  link?: string;
  cover_photo?: { id?: string; picture?: string; images?: RawGraphImage[] };
};
type RawGraphPhoto = {
  id?: string;
  name?: string;
  created_time?: string;
  width?: number;
  height?: number;
  images?: RawGraphImage[];
};

type AlbumItem = {
  id: string;
  name: string;
  description?: string;
  createdTime: string;
  count: number;
  link: string;
  cover?: string;
};

type PhotoItem = {
  id: string;
  caption?: string;
  thumb: string;
  full: string;
  width?: number;
  height?: number;
};

type AlbumsCacheEntry = {
  allValidAlbums: AlbumItem[];
  validAlbumIds: Set<string>;
  fetchedAt: string;
  lastSuccessAtMs: number;
  expiresAt: number;
};

type PhotosCacheEntry = {
  photos: PhotoItem[];
  nextCursor: string | null;
  fetchedAt: string;
  lastSuccessAtMs: number;
  expiresAt: number;
};

let albumsCache: AlbumsCacheEntry | null = null;
const photosCache = new Map<string, PhotosCacheEntry>();
let lastFetchAtIso: string | null = null;
let lastTokenError = false;

function getAllowedOrigins(): Set<string> {
  const extra = (Deno.env.get("ALLOWED_ORIGINS") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return new Set([...DEFAULT_ALLOWED_ORIGINS, ...extra]);
}

function corsHeadersFor(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const allowed = getAllowedOrigins();
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-cache, no-store, must-revalidate",
    Vary: "Origin",
  };
  if (origin && allowed.has(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

function jsonResponse(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: corsHeadersFor(req) });
}

function clampLimit(raw: string | null): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || !raw) return DEFAULT_LIMIT;
  return Math.min(12, Math.max(1, Math.trunc(n)));
}

function pickMidSize(
  images?: RawGraphImage[],
  fallback?: string,
  minW = 720,
  maxW = 1080,
): string | undefined {
  const valid = (images ?? []).filter(
    (i): i is Required<Pick<RawGraphImage, "source">> & RawGraphImage =>
      typeof i.source === "string" && i.source.startsWith("https://"),
  );
  if (valid.length === 0) {
    return typeof fallback === "string" && fallback.startsWith("https://") ? fallback : undefined;
  }
  const inRange = valid
    .filter((i) => (i.width ?? 0) >= minW && (i.width ?? 0) <= maxW)
    .sort((a, b) => (b.width ?? 0) - (a.width ?? 0));
  if (inRange[0]) return inRange[0].source;
  const asc = [...valid].sort((a, b) => (a.width ?? 0) - (b.width ?? 0));
  return asc.find((i) => (i.width ?? 0) >= minW)?.source ?? asc[asc.length - 1]?.source;
}

function normalizeAlbums(rawList: RawGraphAlbum[]): AlbumItem[] {
  const out: AlbumItem[] = [];
  for (const raw of rawList) {
    if (!raw.id || !NUMERIC_ID_REGEX.test(raw.id)) continue;
    const count = Number(raw.count ?? 0);
    if (!Number.isFinite(count) || count <= 0) continue;
    const type = (raw.type ?? "").trim().toLowerCase();
    const name = (raw.name ?? "").trim();
    if (!name || EXCLUDED_ALBUM_TYPES.has(type) || EXCLUDED_ALBUM_NAMES.has(name.toLowerCase())) {
      continue;
    }
    const createdTime = raw.created_time || raw.updated_time || "";
    if (!createdTime) continue;

    const item: AlbumItem = {
      id: raw.id,
      name,
      createdTime,
      count: Math.trunc(count),
      link:
        typeof raw.link === "string" && raw.link.startsWith("https://")
          ? raw.link
          : `https://www.facebook.com/media/set/?set=a.${raw.id}`,
    };
    const desc = (raw.description ?? "").trim();
    if (desc) item.description = desc;
    const cover = pickMidSize(raw.cover_photo?.images, raw.cover_photo?.picture);
    if (cover) item.cover = cover;
    out.push(item);
  }
  out.sort((a, b) => Date.parse(b.createdTime) - Date.parse(a.createdTime));
  return out;
}

function normalizePhotos(rawList: RawGraphPhoto[]): PhotoItem[] {
  const out: PhotoItem[] = [];
  for (const raw of rawList) {
    if (!raw.id) continue;
    const valid = (raw.images ?? []).filter(
      (i) => typeof i.source === "string" && i.source.startsWith("https://"),
    );
    if (valid.length === 0) continue;
    const largest = [...valid].sort((a, b) => (b.width ?? 0) - (a.width ?? 0))[0];
    if (!largest?.source) continue;
    const thumb = pickMidSize(valid, largest.source, 480, 800) ?? largest.source;
    const item: PhotoItem = { id: String(raw.id), thumb, full: largest.source };
    const caption = (raw.name ?? "").trim();
    if (caption) item.caption = caption;
    const w = raw.width ?? largest.width;
    const h = raw.height ?? largest.height;
    if (typeof w === "number" && w > 0) item.width = w;
    if (typeof h === "number" && h > 0) item.height = h;
    out.push(item);
  }
  return out;
}

async function fetchAlbumsFromGraph(pageId: string, token: string): Promise<{
  ok: true;
  entry: AlbumsCacheEntry;
} | {
  ok: false;
  tokenError: boolean;
}> {
  const fields = "id,name,description,created_time,updated_time,count,type,link,cover_photo{id,picture,images}";
  const url = `${GRAPH_BASE}/${GRAPH_VERSION}/${encodeURIComponent(pageId)}/albums?fields=${encodeURIComponent(fields)}&limit=25`;

  try {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const body = (await res.json().catch(() => ({}))) as {
      data?: RawGraphAlbum[];
      error?: { code?: number; type?: string };
    };

    if (!res.ok) {
      const code = body.error?.code;
      const tokenError = res.status === 401 || code === 190 || code === 102 || body.error?.type === "OAuthException";
      console.error(`[facebook-albums] Graph API error status=${res.status} code=${code ?? "unknown"}`);
      return { ok: false, tokenError };
    }

    const allValidAlbums = normalizeAlbums(Array.isArray(body.data) ? body.data : []);
    const now = Date.now();
    const entry: AlbumsCacheEntry = {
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
    console.error("[facebook-albums] Network error querying Graph API");
    return { ok: false, tokenError: false };
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeadersFor(req) });
  }
  if (req.method !== "GET") {
    return jsonResponse(req, { error: "Método no permitido" }, 405);
  }

  const pageId = (Deno.env.get("FACEBOOK_PAGE_ID") ?? DEFAULT_PAGE_ID).trim();
  const token = (Deno.env.get("FACEBOOK_PAGE_ACCESS_TOKEN") ?? "").trim();
  const url = new URL(req.url);
  const mode = (url.searchParams.get("mode") ?? "albums").trim().toLowerCase();

  if (mode === "health") {
    const configured = Boolean(token && NUMERIC_ID_REGEX.test(pageId));
    return jsonResponse(req, {
      configured,
      provider: "meta",
      tokenStatus: !configured ? "unconfigured" : lastTokenError ? "invalid" : "ok",
      lastFetchAt: lastFetchAtIso,
      lastSuccessAt: albumsCache ? new Date(albumsCache.lastSuccessAtMs).toISOString() : null,
      stale: Boolean(albumsCache && Date.now() >= albumsCache.expiresAt),
      albumsCount: albumsCache?.allValidAlbums.length ?? 0,
      newestAlbumTime: albumsCache?.allValidAlbums[0]?.createdTime ?? null,
    });
  }

  if (!token || !NUMERIC_ID_REGEX.test(pageId)) {
    return jsonResponse(req, { configured: false, albums: [], fetchedAt: new Date().toISOString() }, 200);
  }

  if (mode === "photos") {
    const albumId = (url.searchParams.get("albumId") ?? "").trim();
    const after = (url.searchParams.get("after") ?? "").trim();

    if (!NUMERIC_ID_REGEX.test(albumId)) {
      return jsonResponse(req, { configured: true, error: true, photos: [], nextCursor: null }, 404);
    }
    if (after && !SAFE_CURSOR_REGEX.test(after)) {
      return jsonResponse(req, { configured: true, error: true, photos: [], nextCursor: null }, 400);
    }

    if (!albumsCache || albumsCache.expiresAt <= Date.now()) {
      const refreshed = await fetchAlbumsFromGraph(pageId, token);
      if (!refreshed.ok && !albumsCache) {
        return jsonResponse(
          req,
          refreshed.tokenError
            ? { configured: true, tokenError: true, photos: [], nextCursor: null }
            : { configured: true, error: true, photos: [], nextCursor: null },
          200,
        );
      }
    }

    if (!albumsCache?.validAlbumIds.has(albumId)) {
      return jsonResponse(req, { configured: true, notFound: true, photos: [], nextCursor: null }, 404);
    }

    const cacheKey = `${albumId}:${after}`;
    const cachedPhotos = photosCache.get(cacheKey);
    if (cachedPhotos && cachedPhotos.expiresAt > Date.now()) {
      return jsonResponse(req, {
        configured: true,
        photos: cachedPhotos.photos,
        nextCursor: cachedPhotos.nextCursor,
        fetchedAt: cachedPhotos.fetchedAt,
      });
    }

    const fields = "id,name,created_time,images,width,height";
    const graphUrl = `${GRAPH_BASE}/${GRAPH_VERSION}/${encodeURIComponent(albumId)}/photos?fields=${encodeURIComponent(fields)}&limit=${PHOTOS_PER_PAGE}${after ? `&after=${encodeURIComponent(after)}` : ""}`;

    try {
      const res = await fetch(graphUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const body = (await res.json().catch(() => ({}))) as {
        data?: RawGraphPhoto[];
        paging?: { cursors?: { after?: string }; next?: string };
        error?: { code?: number; type?: string };
      };

      if (!res.ok) {
        const code = body.error?.code;
        const tokenError = res.status === 401 || code === 190 || code === 102 || body.error?.type === "OAuthException";
        console.error(`[facebook-albums] Photos error status=${res.status} code=${code ?? "unknown"}`);
        if (!tokenError && cachedPhotos && isStaleUsable(cachedPhotos.lastSuccessAtMs, Date.now())) {
          return jsonResponse(req, {
            configured: true,
            stale: true,
            photos: cachedPhotos.photos,
            nextCursor: cachedPhotos.nextCursor,
          });
        }
        return jsonResponse(
          req,
          tokenError
            ? { configured: true, tokenError: true, photos: [], nextCursor: null }
            : { configured: true, error: true, photos: [], nextCursor: null },
          200,
        );
      }

      const photos = normalizePhotos(Array.isArray(body.data) ? body.data : []);
      const nextCursor = body.paging?.next && body.paging?.cursors?.after ? body.paging.cursors.after : null;
      const now = Date.now();
      const fetchedAt = new Date(now).toISOString();
      photosCache.set(cacheKey, {
        photos,
        nextCursor,
        fetchedAt,
        lastSuccessAtMs: now,
        expiresAt: now + getCacheTtlMs(),
      });

      return jsonResponse(req, { configured: true, photos, nextCursor, fetchedAt });
    } catch {
      if (cachedPhotos && isStaleUsable(cachedPhotos.lastSuccessAtMs, Date.now())) {
        return jsonResponse(req, {
          configured: true,
          stale: true,
          photos: cachedPhotos.photos,
          nextCursor: cachedPhotos.nextCursor,
        });
      }
      return jsonResponse(req, { configured: true, error: true, photos: [], nextCursor: null }, 200);
    }
  }

  // Modo albums (por defecto)
  const limit = clampLimit(url.searchParams.get("limit"));
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  lastFetchAtIso = nowIso;
  if (albumsCache && albumsCache.expiresAt > now) {
    return jsonResponse(req, {
      configured: true,
      albums: albumsCache.allValidAlbums.slice(0, limit),
      fetchedAt: albumsCache.fetchedAt,
    });
  }

  const fetched = await fetchAlbumsFromGraph(pageId, token);
  if (fetched.ok) {
    return jsonResponse(req, {
      configured: true,
      albums: fetched.entry.allValidAlbums.slice(0, limit),
      fetchedAt: fetched.entry.fetchedAt,
    });
  }

  lastTokenError = fetched.tokenError;
  if (!fetched.tokenError && albumsCache && isStaleUsable(albumsCache.lastSuccessAtMs, now)) {
    return jsonResponse(req, {
      configured: true,
      stale: true,
      albums: albumsCache.allValidAlbums.slice(0, limit),
      fetchedAt: albumsCache.fetchedAt,
    });
  }

  if (fetched.tokenError) {
    return jsonResponse(req, { configured: true, tokenError: true, albums: [], fetchedAt: nowIso }, 200);
  }
  return jsonResponse(req, { configured: true, error: true, albums: [], fetchedAt: nowIso }, 200);
});
