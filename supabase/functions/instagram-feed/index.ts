const GRAPH_BASE = "https://graph.instagram.com";
const GRAPH_VERSION = "v21.0";
const MAX_LIMIT = 25;
const DEFAULT_CACHE_TTL_SECONDS = 240;
const MAX_STALE_CACHE_MS = 60 * 60 * 1000;
const FRESH_MEDIA_CACHE_MS = 2 * 60 * 1000;
const REFRESH_THRESHOLD_MS = 30 * 24 * 60 * 60 * 1000;
const TOKEN_EXPIRING_WINDOW_DAYS = 7;
const LONG_LIVED_TOKEN_LIFETIME_DAYS = 60;

const ALLOWED_TYPES = new Set(["reel", "carousel", "image"]);
const STRICT_PERMALINK_REGEX =
  /^https:\/\/www\.instagram\.com\/(reel|p|tv)\/([A-Za-z0-9_-]+)\/?$/;
const NUMERIC_ID_REGEX = /^\d{5,30}$/;

function getCacheTtlMs(): number {
  const raw = Number(Deno.env.get("CACHE_TTL_SECONDS"));
  const seconds =
    Number.isFinite(raw) && raw >= 10 && raw <= 3600 ? Math.trunc(raw) : DEFAULT_CACHE_TTL_SECONDS;
  return seconds * 1000;
}

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-cache, no-store, must-revalidate",
};

type PostKind = "reel" | "carousel" | "image";
type TokenStatus = "ok" | "expiring" | "invalid" | "rate_limited" | "unconfigured";

type InstagramSlide = {
  type: "image" | "video";
  url: string;
  thumbnail?: string;
};

type InstagramPost = {
  id: string;
  shortcode?: string;
  kind: PostKind;
  caption: string;
  permalink: string;
  timestamp: string;
  thumbnail: string;
  videoUrl?: string;
  slides?: InstagramSlide[];
};

type InstagramProfile = {
  username: string;
  followersCount?: number;
  profilePictureUrl?: string;
};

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

type FreshMediaEntry = {
  body: Record<string, unknown>;
  expiresAt: number;
};

let memoryToken: StoredToken | null = null;
let cachedFeed: CachedFeed | null = null;
const freshMediaCache = new Map<string, FreshMediaEntry>();
let lastFetchAtIso: string | null = null;
let lastTokenStatus: TokenStatus = "unconfigured";

function extractShortcode(permalink?: string): string | undefined {
  if (!permalink) return undefined;
  const match = permalink.trim().match(STRICT_PERMALINK_REGEX);
  return match?.[2];
}

function sanitizeTypes(raw: string | null): PostKind[] {
  if (!raw) return ["reel", "carousel", "image"];
  const list = raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s): s is PostKind => ALLOWED_TYPES.has(s));
  return list.length > 0 ? Array.from(new Set(list)) : ["reel", "carousel", "image"];
}

function evaluateTokenStatus(
  hasToken: boolean,
  refreshedAt: string | null,
  status: number | null,
  code: number | null,
  nowMs: number,
): TokenStatus {
  if (!hasToken) return "unconfigured";
  if (status === 401 || code === 190 || code === 102) return "invalid";
  if (status === 429 || code === 4 || code === 17 || code === 32 || code === 613) {
    return "rate_limited";
  }
  if (refreshedAt) {
    const ts = Date.parse(refreshedAt);
    if (Number.isFinite(ts)) {
      const ageDays = (nowMs - ts) / (24 * 60 * 60 * 1000);
      if (LONG_LIVED_TOKEN_LIFETIME_DAYS - ageDays <= TOKEN_EXPIRING_WINDOW_DAYS) {
        return "expiring";
      }
    }
  }
  return "ok";
}

function getSupabaseConfig() {
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return null;
  return { url: url.replace(/\/$/, ""), serviceKey };
}

async function readTokenFromTable(): Promise<StoredToken | null> {
  const sb = getSupabaseConfig();
  if (!sb) return null;
  try {
    const res = await fetch(
      `${sb.url}/rest/v1/instagram_token?select=id,access_token,refreshed_at&limit=1`,
      {
        headers: {
          apikey: sb.serviceKey,
          Authorization: `Bearer ${sb.serviceKey}`,
        },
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
    return {
      id: row.id,
      accessToken: row.access_token,
      refreshedAt: row.refreshed_at ?? new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

async function saveTokenToTable(token: StoredToken): Promise<void> {
  const sb = getSupabaseConfig();
  if (!sb) return;
  try {
    if (typeof token.id === "number") {
      await fetch(`${sb.url}/rest/v1/instagram_token?id=eq.${token.id}`, {
        method: "PATCH",
        headers: {
          apikey: sb.serviceKey,
          Authorization: `Bearer ${sb.serviceKey}`,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify({
          access_token: token.accessToken,
          refreshed_at: token.refreshedAt,
        }),
      });
    } else {
      await fetch(`${sb.url}/rest/v1/instagram_token`, {
        method: "POST",
        headers: {
          apikey: sb.serviceKey,
          Authorization: `Bearer ${sb.serviceKey}`,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify({
          access_token: token.accessToken,
          refreshed_at: token.refreshedAt,
        }),
      });
    }
  } catch {
    console.error("[instagram-feed] No se pudo guardar token renovado.");
  }
}

async function loadActiveToken(): Promise<StoredToken | null> {
  const fromDb = await readTokenFromTable();
  if (fromDb) {
    memoryToken = fromDb;
    return fromDb;
  }
  if (memoryToken) return memoryToken;
  const envToken = Deno.env.get("INSTAGRAM_ACCESS_TOKEN")?.trim();
  if (!envToken) return null;
  const seeded: StoredToken = { accessToken: envToken, refreshedAt: new Date().toISOString() };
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
    const url = new URL(`${GRAPH_BASE}/refresh_access_token`);
    url.searchParams.set("grant_type", "ig_refresh_token");
    url.searchParams.set("access_token", token.accessToken);
    const res = await fetch(url.toString());
    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as { error?: { code?: number } };
      console.error(
        `[instagram-feed] Refresh token error status=${res.status} code=${errBody.error?.code ?? "unknown"}`,
      );
      return token;
    }
    const body = (await res.json()) as { access_token?: string };
    if (!body.access_token) return token;
    const updated: StoredToken = {
      ...token,
      accessToken: body.access_token,
      refreshedAt: new Date().toISOString(),
    };
    memoryToken = updated;
    await saveTokenToTable(updated);
    return updated;
  } catch {
    console.error("[instagram-feed] Error de red al renovar token.");
    return token;
  }
}

type MetaChild = {
  media_type?: string;
  media_url?: string;
  thumbnail_url?: string;
};

type MetaItem = {
  id?: string;
  caption?: string;
  media_type?: string;
  media_product_type?: string;
  media_url?: string;
  thumbnail_url?: string;
  permalink?: string;
  timestamp?: string;
  children?: { data?: MetaChild[] };
};

function normalizeMetaItem(raw: MetaItem): InstagramPost | null {
  if (!raw.id || !raw.permalink || !raw.timestamp) return null;
  if (raw.media_product_type === "STORY") return null;
  const caption = typeof raw.caption === "string" ? raw.caption.trim() : "";
  const shortcode = extractShortcode(raw.permalink);

  if (raw.media_product_type === "REELS" || raw.media_type === "VIDEO") {
    const thumbnail = raw.thumbnail_url ?? raw.media_url;
    if (!thumbnail) return null;
    const post: InstagramPost = {
      id: raw.id,
      kind: "reel",
      caption,
      permalink: raw.permalink,
      timestamp: raw.timestamp,
      thumbnail,
    };
    if (shortcode) post.shortcode = shortcode;
    if (raw.media_url) post.videoUrl = raw.media_url;
    return post;
  }

  if (raw.media_type === "CAROUSEL_ALBUM") {
    const slides: InstagramSlide[] = [];
    for (const c of raw.children?.data ?? []) {
      if (!c.media_url) continue;
      slides.push({
        type: c.media_type === "VIDEO" ? "video" : "image",
        url: c.media_url,
        ...(c.thumbnail_url ? { thumbnail: c.thumbnail_url } : {}),
      });
    }
    const first = slides[0];
    const thumbnail =
      first?.thumbnail ??
      (first?.type === "image" ? first.url : undefined) ??
      raw.thumbnail_url ??
      raw.media_url;
    if (!thumbnail) return null;
    const post: InstagramPost = {
      id: raw.id,
      kind: "carousel",
      caption,
      permalink: raw.permalink,
      timestamp: raw.timestamp,
      thumbnail,
      slides: slides.length > 0 ? slides : [{ type: "image", url: thumbnail }],
    };
    if (shortcode) post.shortcode = shortcode;
    return post;
  }

  if (raw.media_type === "IMAGE" && raw.media_url) {
    const post: InstagramPost = {
      id: raw.id,
      kind: "image",
      caption,
      permalink: raw.permalink,
      timestamp: raw.timestamp,
      thumbnail: raw.media_url,
    };
    if (shortcode) post.shortcode = shortcode;
    return post;
  }

  return null;
}

function respond(
  feed: CachedFeed,
  types: PostKind[],
  limit: number,
  stale: boolean,
  tokenStatus: TokenStatus,
) {
  const allowed = new Set(types);
  return new Response(
    JSON.stringify({
      configured: true,
      tokenStatus,
      profile: feed.profile,
      posts: feed.allPosts.filter((p) => allowed.has(p.kind)).slice(0, limit),
      fetchedAt: feed.fetchedAt,
      stale,
    }),
    { status: 200, headers: CORS_HEADERS },
  );
}

async function refreshFullFeed(stored: StoredToken, now: number): Promise<
  | { ok: true; feed: CachedFeed; status: TokenStatus }
  | { ok: false; httpStatus: number | null; code: number | null; status: TokenStatus }
> {
  try {
    const activeToken = await maybeRefreshToken(stored);
    const profileUrl = new URL(`${GRAPH_BASE}/${GRAPH_VERSION}/me`);
    profileUrl.searchParams.set("fields", "username,followers_count,profile_picture_url");
    profileUrl.searchParams.set("access_token", activeToken.accessToken);

    const mediaUrl = new URL(`${GRAPH_BASE}/${GRAPH_VERSION}/me/media`);
    mediaUrl.searchParams.set(
      "fields",
      "id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,children{media_type,media_url,thumbnail_url}",
    );
    mediaUrl.searchParams.set("limit", String(MAX_LIMIT));
    mediaUrl.searchParams.set("access_token", activeToken.accessToken);

    const [profileRes, mediaRes] = await Promise.all([
      fetch(profileUrl.toString()),
      fetch(mediaUrl.toString()),
    ]);

    if (!mediaRes.ok) {
      const errBody = (await mediaRes.json().catch(() => ({}))) as { error?: { code?: number } };
      const code = errBody.error?.code ?? null;
      const tokenStatus = evaluateTokenStatus(true, activeToken.refreshedAt, mediaRes.status, code, now);
      console.error(`[instagram-feed] Meta error status=${mediaRes.status} code=${code ?? "unknown"}`);
      return { ok: false, httpStatus: mediaRes.status, code, status: tokenStatus };
    }

    const profileRaw = profileRes.ok
      ? ((await profileRes.json()) as {
          username?: string;
          followers_count?: number;
          profile_picture_url?: string;
        })
      : null;
    const mediaRaw = (await mediaRes.json()) as { data?: MetaItem[] };

    const profile: InstagramProfile | null = profileRaw?.username
      ? {
          username: profileRaw.username.replace(/^@/, ""),
          followersCount:
            typeof profileRaw.followers_count === "number" ? profileRaw.followers_count : undefined,
          profilePictureUrl: profileRaw.profile_picture_url,
        }
      : null;

    const allPosts = (mediaRaw.data ?? [])
      .map(normalizeMetaItem)
      .filter((p): p is InstagramPost => p !== null)
      .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));

    const tokenStatus = evaluateTokenStatus(true, activeToken.refreshedAt, null, null, now);
    const feed: CachedFeed = {
      profile,
      allPosts,
      validPostIds: new Set(allPosts.map((p) => p.id)),
      fetchedAt: new Date(now).toISOString(),
      lastSuccessAtMs: now,
      expiresAt: now + getCacheTtlMs(),
    };
    cachedFeed = feed;
    lastTokenStatus = tokenStatus;
    return { ok: true, feed, status: tokenStatus };
  } catch {
    console.error("[instagram-feed] Network error querying Meta.");
    return {
      ok: false,
      httpStatus: null,
      code: null,
      status: evaluateTokenStatus(true, stored.refreshedAt, null, null, now),
    };
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  const url = new URL(req.url);
  const now = Date.now();
  const mode = (url.searchParams.get("mode") ?? "feed").trim().toLowerCase();

  // Renovación programada semanal (pg_cron)
  if (req.method === "POST" && url.searchParams.get("action") === "refresh-token") {
    const expectedSecret = (Deno.env.get("CRON_SECRET") ?? "").trim();
    const receivedSecret = (req.headers.get("x-cron-secret") ?? "").trim();
    if (!expectedSecret || receivedSecret !== expectedSecret) {
      return new Response(JSON.stringify({ ok: false, error: "No autorizado" }), {
        status: 401,
        headers: CORS_HEADERS,
      });
    }
    const storedToken = await loadActiveToken();
    if (!storedToken) {
      return new Response(
        JSON.stringify({ ok: true, refreshed: false, reason: "no_token_configured" }),
        { status: 200, headers: CORS_HEADERS },
      );
    }
    const updated = await maybeRefreshToken(storedToken);
    return new Response(
      JSON.stringify({
        ok: true,
        refreshed: updated.refreshedAt !== storedToken.refreshedAt,
        checkedAt: new Date(now).toISOString(),
      }),
      { status: 200, headers: CORS_HEADERS },
    );
  }

  // Modo health: metadatos públicos sin token
  if (mode === "health") {
    const storedToken = await loadActiveToken();
    const newest = cachedFeed?.allPosts[0] ?? null;
    const tokenStatus = storedToken
      ? lastTokenStatus === "invalid" || lastTokenStatus === "rate_limited"
        ? lastTokenStatus
        : evaluateTokenStatus(true, storedToken.refreshedAt, null, null, now)
      : "unconfigured";

    return new Response(
      JSON.stringify({
        configured: Boolean(storedToken),
        tokenStatus,
        tokenRefreshedAt: storedToken?.refreshedAt ?? null,
        lastFetchAt: lastFetchAtIso,
        lastSuccessAt: cachedFeed ? new Date(cachedFeed.lastSuccessAtMs).toISOString() : null,
        stale: Boolean(cachedFeed && now >= cachedFeed.expiresAt),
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
      }),
      { status: 200, headers: CORS_HEADERS },
    );
  }

  // Modo media: URL fresca para el visor (caché máx. 2 min, validando pertenencia al perfil)
  if (mode === "media") {
    const id = (url.searchParams.get("id") ?? "").trim();
    if (!NUMERIC_ID_REGEX.test(id)) {
      return new Response(JSON.stringify({ found: false, id, fetchedAt: new Date(now).toISOString() }), {
        status: 404,
        headers: CORS_HEADERS,
      });
    }

    const stored = await loadActiveToken();
    if (!stored) {
      return new Response(
        JSON.stringify({ configured: false, found: false, id, fetchedAt: new Date(now).toISOString() }),
        { status: 200, headers: CORS_HEADERS },
      );
    }

    if (!cachedFeed || cachedFeed.expiresAt <= now) {
      await refreshFullFeed(stored, now);
    }

    if (!cachedFeed?.validPostIds.has(id)) {
      return new Response(JSON.stringify({ found: false, id, fetchedAt: new Date(now).toISOString() }), {
        status: 404,
        headers: CORS_HEADERS,
      });
    }

    const force = url.searchParams.get("force") === "1";
    const cachedItem = freshMediaCache.get(id);
    if (!force && cachedItem && cachedItem.expiresAt > now) {
      return new Response(JSON.stringify(cachedItem.body), { status: 200, headers: CORS_HEADERS });
    }

    try {
      const activeToken = await maybeRefreshToken(stored);
      const itemUrl = new URL(`${GRAPH_BASE}/${GRAPH_VERSION}/${encodeURIComponent(id)}`);
      itemUrl.searchParams.set(
        "fields",
        "id,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,children{media_type,media_url,thumbnail_url}",
      );
      itemUrl.searchParams.set("access_token", activeToken.accessToken);

      const res = await fetch(itemUrl.toString());
      if (!res.ok) {
        return new Response(
          JSON.stringify({ found: true, id, error: true, fetchedAt: new Date(now).toISOString() }),
          { status: 200, headers: CORS_HEADERS },
        );
      }
      const raw = (await res.json()) as MetaItem;
      const normalized = normalizeMetaItem({
        ...raw,
        timestamp: raw.timestamp ?? cachedFeed.allPosts.find((p) => p.id === id)?.timestamp,
      });
      const body = {
        found: true,
        id,
        shortcode: normalized?.shortcode,
        permalink: normalized?.permalink,
        thumbnail: normalized?.thumbnail,
        videoUrl: normalized?.videoUrl,
        slides: normalized?.slides,
        fetchedAt: new Date(now).toISOString(),
      };
      freshMediaCache.set(id, { body, expiresAt: now + FRESH_MEDIA_CACHE_MS });
      return new Response(JSON.stringify(body), { status: 200, headers: CORS_HEADERS });
    } catch {
      return new Response(
        JSON.stringify({ found: true, id, error: true, fetchedAt: new Date(now).toISOString() }),
        { status: 200, headers: CORS_HEADERS },
      );
    }
  }

  // Modo feed (por defecto)
  lastFetchAtIso = new Date(now).toISOString();
  const rawLimit = Number(url.searchParams.get("limit") ?? MAX_LIMIT);
  const limit = Number.isInteger(rawLimit)
    ? Math.min(Math.max(rawLimit, 1), MAX_LIMIT)
    : MAX_LIMIT;
  const types = sanitizeTypes(url.searchParams.get("includeTypes"));

  if (cachedFeed && now < cachedFeed.expiresAt) {
    return respond(cachedFeed, types, limit, false, lastTokenStatus);
  }

  const stored = await loadActiveToken();
  if (!stored) {
    lastTokenStatus = "unconfigured";
    return new Response(
      JSON.stringify({
        configured: false,
        tokenStatus: "unconfigured",
        profile: null,
        posts: [],
        fetchedAt: new Date(now).toISOString(),
        stale: false,
      }),
      { status: 200, headers: CORS_HEADERS },
    );
  }

  const refreshed = await refreshFullFeed(stored, now);
  if (refreshed.ok) {
    return respond(refreshed.feed, types, limit, false, refreshed.status);
  }

  lastTokenStatus = refreshed.status;
  const tokenError = refreshed.status === "invalid";
  if (!tokenError && cachedFeed && now - cachedFeed.lastSuccessAtMs <= MAX_STALE_CACHE_MS) {
    return respond(cachedFeed, types, limit, true, refreshed.status);
  }

  return new Response(
    JSON.stringify({
      configured: true,
      error: true,
      tokenError,
      tokenStatus: refreshed.status,
      profile: null,
      posts: [],
      fetchedAt: new Date(now).toISOString(),
      stale: false,
    }),
    { status: 200, headers: CORS_HEADERS },
  );
});
