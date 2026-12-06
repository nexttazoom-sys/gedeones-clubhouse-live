const CHANNEL_URL = "https://www.youtube.com/@academiagedeones";
const DEFAULT_CHANNEL_ID = "UCcgT1OgA6BzaZC73Ols_Wig";
const MAX_VIDEOS = 15;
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

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-cache, no-store, must-revalidate",
};

type LiveCategory = "futbol" | "basquet" | "general";

type LiveFeedVideo = {
  id: string;
  title: string;
  publishedAt?: string;
  thumbnail: string;
  category: LiveCategory;
  views?: number;
  duration?: string;
  embeddable?: boolean;
};

type LiveFeedResponse = {
  videos: LiveFeedVideo[];
  channelId: string;
  fetchedAt: string;
  stale: boolean;
};

const LOWERCASE_CONNECTORS = new Set([
  "a",
  "al",
  "con",
  "de",
  "del",
  "el",
  "en",
  "la",
  "las",
  "los",
  "o",
  "para",
  "por",
  "un",
  "una",
  "y",
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
]);

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)));
}

function normalizeForMatching(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function isMostlyUppercase(text: string): boolean {
  const letters = text.match(/\p{L}/gu);
  if (!letters || letters.length < 4) return false;
  const upper = letters.filter((ch) => ch === ch.toUpperCase() && ch !== ch.toLowerCase()).length;
  return upper / letters.length >= 0.75;
}

function formatSegmentCase(segment: string): string {
  return segment
    .split(/\s+/)
    .filter(Boolean)
    .map((word, index) => {
      if (/^([A-Z]\.){2,}$/.test(word)) return word;
      const lower = word.toLowerCase();
      if (lower === "vs" || lower === "vs.") return "vs.";
      if (index > 0 && LOWERCASE_CONNECTORS.has(lower)) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(" ");
}

function cleanVideoTitle(rawTitle: string): string {
  const decoded = decodeXmlEntities(rawTitle)
    .replace(/#[\p{L}\p{N}_-]+/gu, " ")
    .replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, " ")
    .replace(/\[?\ben\s+vivo\b\]?/gi, " ")
    .replace(/[¡!]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!decoded) return rawTitle.trim();
  const shouty = isMostlyUppercase(decoded);
  const segments = decoded
    .split(/\s*(?:\||·)\s*/)
    .map((s) => s.replace(/^[-–—:\s]+|[-–—:\s]+$/g, "").trim())
    .filter(Boolean);

  if (segments.length === 0) return decoded;
  return segments.map((s) => (shouty ? formatSegmentCase(s) : s)).join(" · ");
}

function deriveLiveCategory(title: string): LiveCategory {
  const normalized = normalizeForMatching(title);
  if (/\b(basquet|basket|baloncesto)\b/.test(normalized)) return "basquet";
  if (
    /\b(futbol|liga|torneo|copa|vs\.?|arquero|arqueros)\b/.test(normalized) ||
    /\bsub[\s-]*(8|9|10|11|12|13|14)\b/.test(normalized)
  ) {
    return "futbol";
  }
  return "general";
}

function formatIsoDuration(iso?: string): string | undefined {
  if (!iso) return undefined;
  const match = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!match) return undefined;
  const hours = Number(match[1] ?? 0);
  const minutes = Number(match[2] ?? 0);
  const seconds = Number(match[3] ?? 0);
  if (hours === 0 && minutes === 0 && seconds === 0) return undefined;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function parseYouTubeRssXml(xml: string, limit: number): LiveFeedVideo[] {
  const seen = new Set<string>();
  const videos: LiveFeedVideo[] = [];

  for (const match of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const block = match[1] ?? "";
    const id = block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1]?.trim();
    if (!id || seen.has(id)) continue;

    const linkHref = block.match(/<link[^>]+href="([^"]+)"/)?.[1] ?? "";
    if (linkHref.includes("/shorts/")) continue;

    const rawTitle = block.match(/<title>([\s\S]*?)<\/title>/)?.[1]?.trim() ?? "";
    if (!rawTitle) continue;

    const publishedAt = block.match(/<published>([^<]+)<\/published>/)?.[1]?.trim();
    const viewsRaw = block.match(/<media:statistics[^>]+views="(\d+)"/)?.[1];
    const title = cleanVideoTitle(rawTitle);

    seen.add(id);
    videos.push({
      id,
      title,
      publishedAt,
      thumbnail: `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`,
      category: deriveLiveCategory(title),
      views: viewsRaw ? Number(viewsRaw) : undefined,
    });
  }

  videos.sort((a, b) => {
    const timeA = a.publishedAt ? Date.parse(a.publishedAt) : 0;
    const timeB = b.publishedAt ? Date.parse(b.publishedAt) : 0;
    return timeB - timeA;
  });

  return videos.slice(0, limit);
}

let cachedChannelId = DEFAULT_CHANNEL_ID;
let cachedResponse: {
  data: LiveFeedResponse;
  lastSuccessAtMs: number;
  expiresAt: number;
} | null = null;
let lastFetchAtIso: string | null = null;

async function resolveChannelId(): Promise<string> {
  if (cachedChannelId) return cachedChannelId;
  const res = await fetch(CHANNEL_URL, {
    headers: { "Accept-Language": "es-CL,es;q=0.9" },
  });
  if (!res.ok) throw new Error(`No se pudo resolver channelId (HTTP ${res.status})`);
  const html = await res.text();
  const id =
    html.match(/"channelId":"(UC[\w-]{22})"/)?.[1] ??
    html.match(/<link[^>]+rel="canonical"[^>]+href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/i)?.[1];
  if (!id) throw new Error("channelId no encontrado");
  cachedChannelId = id;
  return id;
}

async function fetchViaDataApi(
  channelId: string,
  apiKey: string,
  limit: number,
): Promise<LiveFeedVideo[]> {
  const uploadsPlaylistId = `UU${channelId.slice(2)}`;
  const listUrl = new URL("https://www.googleapis.com/youtube/v3/playlistItems");
  listUrl.searchParams.set("part", "snippet,contentDetails");
  listUrl.searchParams.set("playlistId", uploadsPlaylistId);
  listUrl.searchParams.set("maxResults", String(Math.min(limit * 2, 50)));
  listUrl.searchParams.set("key", apiKey);

  const listRes = await fetch(listUrl.toString());
  if (!listRes.ok) throw new Error(`YouTube Data API list HTTP ${listRes.status}`);
  const listJson = (await listRes.json()) as {
    items?: Array<{ contentDetails?: { videoId?: string } }>;
  };

  const ids = (listJson.items ?? [])
    .map((item) => item.contentDetails?.videoId)
    .filter((id): id is string => Boolean(id));
  if (ids.length === 0) return [];

  const detailsUrl = new URL("https://www.googleapis.com/youtube/v3/videos");
  detailsUrl.searchParams.set("part", "snippet,contentDetails,statistics,status");
  detailsUrl.searchParams.set("id", ids.join(","));
  detailsUrl.searchParams.set("key", apiKey);

  const detailsRes = await fetch(detailsUrl.toString());
  if (!detailsRes.ok) throw new Error(`YouTube Data API videos HTTP ${detailsRes.status}`);
  const detailsJson = (await detailsRes.json()) as {
    items?: Array<{
      id: string;
      snippet?: { title?: string; publishedAt?: string };
      contentDetails?: { duration?: string };
      statistics?: { viewCount?: string };
      status?: { embeddable?: boolean };
    }>;
  };

  const videos: LiveFeedVideo[] = [];
  for (const item of detailsJson.items ?? []) {
    const iso = item.contentDetails?.duration;
    const match = iso?.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
    const totalSeconds =
      Number(match?.[1] ?? 0) * 3600 + Number(match?.[2] ?? 0) * 60 + Number(match?.[3] ?? 0);
    if (totalSeconds > 0 && totalSeconds <= 60) continue;

    const rawTitle = item.snippet?.title ?? "";
    if (!rawTitle) continue;
    const title = cleanVideoTitle(rawTitle);

    videos.push({
      id: item.id,
      title,
      publishedAt: item.snippet?.publishedAt,
      thumbnail: `https://i.ytimg.com/vi/${item.id}/maxresdefault.jpg`,
      category: deriveLiveCategory(title),
      views: item.statistics?.viewCount ? Number(item.statistics.viewCount) : undefined,
      duration: formatIsoDuration(iso),
      embeddable: item.status?.embeddable,
    });
  }

  videos.sort((a, b) => {
    const timeA = a.publishedAt ? Date.parse(a.publishedAt) : 0;
    const timeB = b.publishedAt ? Date.parse(b.publishedAt) : 0;
    return timeB - timeA;
  });

  return videos.slice(0, limit);
}

async function fetchViaRss(channelId: string, limit: number): Promise<LiveFeedVideo[]> {
  const res = await fetch(
    `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`,
  );
  if (!res.ok) throw new Error(`YouTube RSS HTTP ${res.status}`);
  const xml = await res.text();
  return parseYouTubeRssXml(xml, limit);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  const url = new URL(req.url);
  const mode = (url.searchParams.get("mode") ?? "feed").trim().toLowerCase();

  if (mode === "health") {
    const newest = cachedResponse?.data.videos[0] ?? null;
    return new Response(
      JSON.stringify({
        configured: Boolean(cachedChannelId),
        source: Deno.env.get("YOUTUBE_API_KEY") ? "data_api" : "rss",
        channelId: cachedChannelId,
        lastFetchAt: lastFetchAtIso,
        lastSuccessAt: cachedResponse
          ? new Date(cachedResponse.lastSuccessAtMs).toISOString()
          : null,
        stale: Boolean(cachedResponse && Date.now() >= cachedResponse.expiresAt),
        videosCount: cachedResponse?.data.videos.length ?? 0,
        newestVideoId: newest?.id ?? null,
        newestPublishedAt: newest?.publishedAt ?? null,
      }),
      { status: 200, headers: CORS_HEADERS },
    );
  }

  const rawLimit = Number(url.searchParams.get("limit") ?? MAX_VIDEOS);
  const limit = Number.isInteger(rawLimit)
    ? Math.min(Math.max(rawLimit, 1), MAX_VIDEOS)
    : MAX_VIDEOS;

  const now = Date.now();
  lastFetchAtIso = new Date(now).toISOString();
  if (cachedResponse && now < cachedResponse.expiresAt) {
    return new Response(
      JSON.stringify({
        ...cachedResponse.data,
        videos: cachedResponse.data.videos.slice(0, limit),
      }),
      { status: 200, headers: CORS_HEADERS },
    );
  }

  try {
    const channelId = await resolveChannelId();
    const apiKey = Deno.env.get("YOUTUBE_API_KEY");
    const videos = apiKey
      ? await fetchViaDataApi(channelId, apiKey, MAX_VIDEOS)
      : await fetchViaRss(channelId, MAX_VIDEOS);

    const payload: LiveFeedResponse = {
      videos,
      channelId,
      fetchedAt: new Date(now).toISOString(),
      stale: false,
    };

    cachedResponse = {
      data: payload,
      lastSuccessAtMs: now,
      expiresAt: now + getCacheTtlMs(),
    };

    return new Response(
      JSON.stringify({ ...payload, videos: payload.videos.slice(0, limit) }),
      { status: 200, headers: CORS_HEADERS },
    );
  } catch {
    if (cachedResponse && isStaleUsable(cachedResponse.lastSuccessAtMs, now)) {
      return new Response(
        JSON.stringify({
          ...cachedResponse.data,
          videos: cachedResponse.data.videos.slice(0, limit),
          stale: true,
        }),
        { status: 200, headers: CORS_HEADERS },
      );
    }

    return new Response(
      JSON.stringify({
        videos: [],
        channelId: cachedChannelId,
        fetchedAt: new Date(now).toISOString(),
        stale: true,
      } satisfies LiveFeedResponse),
      { status: 200, headers: CORS_HEADERS },
    );
  }
});
