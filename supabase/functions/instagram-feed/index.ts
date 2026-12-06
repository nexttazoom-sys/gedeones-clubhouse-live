const GRAPH_BASE = "https://graph.instagram.com";
const GRAPH_VERSION = "v21.0";
const MAX_LIMIT = 25;
const DEFAULT_CACHE_TTL_SECONDS = 240;
const REFRESH_THRESHOLD_MS = 30 * 24 * 60 * 60 * 1000;

function getCacheTtlMs(): number {
  const raw = Number(Deno.env.get("CACHE_TTL_SECONDS"));
  const seconds =
    Number.isFinite(raw) && raw >= 10 && raw <= 3600 ? Math.trunc(raw) : DEFAULT_CACHE_TTL_SECONDS;
  return seconds * 1000;
}

const ALLOWED_TYPES = new Set(["reel", "carousel", "image"]);

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-cache, no-store, must-revalidate",
};

type PostKind = "reel" | "carousel" | "image";

type InstagramSlide = {
  type: "image" | "video";
  url: string;
  thumbnail?: string;
};

type InstagramPost = {
  id: string;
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
  fetchedAt: string;
  expiresAt: number;
};

let memoryToken: StoredToken | null = null;
let cachedFeed: CachedFeed | null = null;

function sanitizeTypes(raw: string | null): PostKind[] {
  if (!raw) return ["reel", "carousel"];
  const list = raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s): s is PostKind => ALLOWED_TYPES.has(s));
  return list.length > 0 ? Array.from(new Set(list)) : ["reel", "carousel"];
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
    console.error("[instagram-feed] No se pudo guardar el token renovado.");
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
    const url = new URL(`${GRAPH_BASE}/refresh_access_token`);
    url.searchParams.set("grant_type", "ig_refresh_token");
    url.searchParams.set("access_token", token.accessToken);

    const res = await fetch(url.toString());
    if (!res.ok) {
      console.error(`[instagram-feed] Falló renovación del token (HTTP ${res.status}).`);
      return token;
    }
    const data = (await res.json()) as { access_token?: string };
    if (!data.access_token) return token;

    const updated: StoredToken = {
      ...token,
      accessToken: data.access_token,
      refreshedAt: new Date().toISOString(),
    };
    memoryToken = updated;
    await saveTokenToTable(updated);
    return updated;
  } catch {
    console.error("[instagram-feed] Error al renovar el token de Instagram.");
    return token;
  }
}

type MetaChild = { media_type?: string; media_url?: string; thumbnail_url?: string };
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
  if (!raw.id || !raw.permalink || !raw.timestamp || raw.media_product_type === "STORY") {
    return null;
  }
  const caption = typeof raw.caption === "string" ? raw.caption.trim() : "";

  if (raw.media_product_type === "REELS" || raw.media_type === "VIDEO") {
    const thumbnail = raw.thumbnail_url ?? raw.media_url;
    if (!thumbnail) return null;
    return {
      id: raw.id,
      kind: "reel",
      caption,
      permalink: raw.permalink,
      timestamp: raw.timestamp,
      thumbnail,
      videoUrl: raw.media_url,
    };
  }

  if (raw.media_type === "CAROUSEL_ALBUM") {
    const slides: InstagramSlide[] = (raw.children?.data ?? [])
      .filter((c): c is MetaChild & { media_url: string } => Boolean(c.media_url))
      .map((c) => ({
        type: c.media_type === "VIDEO" ? "video" : "image",
        url: c.media_url,
        thumbnail: c.thumbnail_url,
      }));
    const first = slides[0];
    const thumbnail =
      first?.thumbnail ??
      (first?.type === "image" ? first.url : undefined) ??
      raw.thumbnail_url ??
      raw.media_url;
    if (!thumbnail) return null;
    return {
      id: raw.id,
      kind: "carousel",
      caption,
      permalink: raw.permalink,
      timestamp: raw.timestamp,
      thumbnail,
      slides: slides.length > 0 ? slides : [{ type: "image", url: thumbnail }],
    };
  }

  if (raw.media_type === "IMAGE" && raw.media_url) {
    return {
      id: raw.id,
      kind: "image",
      caption,
      permalink: raw.permalink,
      timestamp: raw.timestamp,
      thumbnail: raw.media_url,
    };
  }

  return null;
}

function respond(feed: CachedFeed, types: PostKind[], limit: number, stale: boolean) {
  const allowed = new Set(types);
  return new Response(
    JSON.stringify({
      configured: true,
      profile: feed.profile,
      posts: feed.allPosts.filter((p) => allowed.has(p.kind)).slice(0, limit),
      fetchedAt: feed.fetchedAt,
      stale,
    }),
    { status: 200, headers: CORS_HEADERS },
  );
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  const url = new URL(req.url);
  const now = Date.now();

  // Renovación programada semanal (pg_cron): POST con cabecera x-cron-secret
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

  const rawLimit = Number(url.searchParams.get("limit") ?? MAX_LIMIT);
  const limit = Number.isInteger(rawLimit)
    ? Math.min(Math.max(rawLimit, 1), MAX_LIMIT)
    : MAX_LIMIT;
  const types = sanitizeTypes(url.searchParams.get("includeTypes"));

  if (cachedFeed && now < cachedFeed.expiresAt) {
    return respond(cachedFeed, types, limit, false);
  }

  const stored = await loadActiveToken();
  if (!stored) {
    return new Response(
      JSON.stringify({
        configured: false,
        profile: null,
        posts: [],
        fetchedAt: new Date(now).toISOString(),
        stale: false,
      }),
      { status: 200, headers: CORS_HEADERS },
    );
  }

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
      throw new Error(`Instagram media HTTP ${mediaRes.status}`);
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

    cachedFeed = {
      profile,
      allPosts,
      fetchedAt: new Date(now).toISOString(),
      expiresAt: now + getCacheTtlMs(),
    };

    return respond(cachedFeed, types, limit, false);
  } catch {
    console.error("[instagram-feed] Error al consultar Instagram.");
    if (cachedFeed) {
      return respond(cachedFeed, types, limit, true);
    }
    return new Response(
      JSON.stringify({
        configured: true,
        error: true,
        profile: null,
        posts: [],
        fetchedAt: new Date(now).toISOString(),
        stale: true,
      }),
      { status: 200, headers: CORS_HEADERS },
    );
  }
});
