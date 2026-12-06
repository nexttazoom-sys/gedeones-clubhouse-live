import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { resolveServerCacheTtlMs } from "@/config/autoRefresh.config";
import { LIVE_CONFIG } from "@/config/live.config";
import {
  cleanVideoTitle,
  deriveLiveCategory,
  extractChannelIdFromHtml,
  formatIsoDuration,
  parseYouTubeRssXml,
  type LiveFeedResponse,
  type LiveFeedVideo,
} from "@/lib/youtube-feed-parser";

const MAX_STALE_CACHE_MS = 60 * 60 * 1000;

function getCacheTtlMs(): number {
  return resolveServerCacheTtlMs(process.env["CACHE_TTL_SECONDS"]);
}

function isStaleUsable(lastSuccessAtMs: number, nowMs: number): boolean {
  return Number.isFinite(lastSuccessAtMs) && nowMs - lastSuccessAtMs < MAX_STALE_CACHE_MS;
}

const feedInputSchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(LIVE_CONFIG.maxVideos).optional(),
  })
  .optional();

let cachedChannelId: string = LIVE_CONFIG.channelId;
let cachedResponse: {
  data: LiveFeedResponse;
  lastSuccessAtMs: number;
  expiresAt: number;
} | null = null;
let lastFetchAtIso: string | null = null;

async function resolveChannelId(): Promise<string> {
  if (cachedChannelId) return cachedChannelId;
  const res = await fetch(LIVE_CONFIG.channelUrl, {
    headers: { "Accept-Language": "es-CL,es;q=0.9" },
  });
  if (!res.ok) {
    throw new Error(`No se pudo resolver el canal (HTTP ${res.status})`);
  }
  const html = await res.text();
  const id = extractChannelIdFromHtml(html);
  if (!id) throw new Error("No se encontró channelId en el canal de YouTube");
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
    items?: Array<{
      contentDetails?: { videoId?: string };
    }>;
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

/**
 * Función de servidor (youtube-feed): consulta el canal oficial de YouTube sin CORS,
 * cachea en memoria por LIVE_CONFIG.refreshMinutes y ante error devuelve la última copia cacheada.
 */
export const getYouTubeFeed = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => feedInputSchema.parse(input))
  .handler(async ({ data }): Promise<LiveFeedResponse> => {
    const limit = data?.limit ?? LIVE_CONFIG.maxVideos;
    const now = Date.now();
    lastFetchAtIso = new Date(now).toISOString();

    if (cachedResponse && now < cachedResponse.expiresAt) {
      return {
        ...cachedResponse.data,
        videos: cachedResponse.data.videos.slice(0, limit),
      };
    }

    try {
      const channelId = await resolveChannelId();
      const apiKey = process.env["YOUTUBE_API_KEY"];
      const videos = apiKey
        ? await fetchViaDataApi(channelId, apiKey, LIVE_CONFIG.maxVideos)
        : await fetchViaRss(channelId, LIVE_CONFIG.maxVideos);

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

      return {
        ...payload,
        videos: payload.videos.slice(0, limit),
      };
    } catch {
      if (cachedResponse && isStaleUsable(cachedResponse.lastSuccessAtMs, now)) {
        return {
          ...cachedResponse.data,
          videos: cachedResponse.data.videos.slice(0, limit),
          stale: true,
        };
      }

      return {
        videos: [],
        channelId: cachedChannelId,
        fetchedAt: new Date(now).toISOString(),
        stale: true,
      };
    }
  });

export type YouTubeFeedHealthResponse = {
  configured: boolean;
  source: "data_api" | "rss";
  channelId: string;
  lastFetchAt: string | null;
  lastSuccessAt: string | null;
  stale: boolean;
  videosCount: number;
  newestVideoId: string | null;
  newestPublishedAt: string | null;
};

/** Metadatos públicos de salud del feed de YouTube (sin claves ni datos personales). */
export const getYouTubeFeedHealth = createServerFn({ method: "GET" }).handler(
  async (): Promise<YouTubeFeedHealthResponse> => {
    const newest = cachedResponse?.data.videos[0] ?? null;
    return {
      configured: Boolean(cachedChannelId),
      source: process.env["YOUTUBE_API_KEY"] ? "data_api" : "rss",
      channelId: cachedChannelId,
      lastFetchAt: lastFetchAtIso,
      lastSuccessAt: cachedResponse
        ? new Date(cachedResponse.lastSuccessAtMs).toISOString()
        : null,
      stale: Boolean(cachedResponse && Date.now() >= cachedResponse.expiresAt),
      videosCount: cachedResponse?.data.videos.length ?? 0,
      newestVideoId: newest?.id ?? null,
      newestPublishedAt: newest?.publishedAt ?? null,
    };
  },
);
