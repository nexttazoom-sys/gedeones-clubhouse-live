export type LiveCategory = "futbol" | "basquet" | "general";
export type LiveFilter = "todos" | "futbol" | "basquet";

export type LiveFeedVideo = {
  id: string;
  title: string;
  publishedAt?: string | undefined;
  thumbnail: string;
  category: LiveCategory;
  views?: number | undefined;
  duration?: string | undefined;
  embeddable?: boolean | undefined;
};

export type LiveFeedResponse = {
  videos: LiveFeedVideo[];
  channelId: string;
  fetchedAt: string;
  stale: boolean;
};

export const LIVE_CATEGORY_LABELS: Record<LiveCategory, string> = {
  futbol: "Fútbol",
  basquet: "Básquet Femenino",
  general: "Gedeones LIVE",
};

export const LIVE_FILTER_OPTIONS: { value: LiveFilter; label: string }[] = [
  { value: "todos", label: "Todos" },
  { value: "futbol", label: "Fútbol" },
  { value: "basquet", label: "Básquet Femenino" },
];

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

export function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)));
}

export function normalizeForMatching(text: string): string {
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
  const words = segment.split(/\s+/).filter(Boolean);
  return words
    .map((word, index) => {
      if (/^([A-Z]\.){2,}$/.test(word)) return word;
      const lower = word.toLowerCase();
      if (lower === "vs" || lower === "vs.") return "vs.";
      if (index > 0 && LOWERCASE_CONNECTORS.has(lower)) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(" ");
}

/** Limpia títulos ruidosos de YouTube (emojis, hashtags, "EN VIVO" y mayúsculas totales). */
export function cleanVideoTitle(rawTitle: string): string {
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

  return segments.map((segment) => (shouty ? formatSegmentCase(segment) : segment)).join(" · ");
}

/** Deriva la categoría automáticamente desde palabras clave del título (sin tildes ni mayúsculas). */
export function deriveLiveCategory(title: string): LiveCategory {
  const normalized = normalizeForMatching(title);
  if (/\b(basquet|basket|baloncesto)\b/.test(normalized)) {
    return "basquet";
  }
  if (
    /\b(futbol|liga|torneo|copa|vs\.?|arquero|arqueros)\b/.test(normalized) ||
    /\bsub[\s-]*(8|9|10|11|12|13|14)\b/.test(normalized)
  ) {
    return "futbol";
  }
  return "general";
}

/** Extrae el channelId (UC + 22 caracteres) desde el HTML público de un canal de YouTube. */
export function extractChannelIdFromHtml(html: string): string | null {
  const jsonMatch = html.match(/"channelId":"(UC[\w-]{22})"/);
  if (jsonMatch?.[1]) return jsonMatch[1];
  const canonicalMatch = html.match(
    /<link[^>]+rel="canonical"[^>]+href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/i,
  );
  return canonicalMatch?.[1] ?? null;
}

/** Convierte duración ISO 8601 de YouTube (ej. PT8M35S) a formato legible (8:35 o 1:05:12). */
export function formatIsoDuration(iso?: string): string | undefined {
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

export function formatSecondsDuration(totalSeconds?: number): string | undefined {
  if (!totalSeconds || totalSeconds <= 0) return undefined;
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = Math.floor(totalSeconds % 60);
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

/** Parsea el feed Atom RSS público de YouTube a JSON limpio, sin Shorts ni duplicados. */
export function parseYouTubeRssXml(xml: string, limit = 15): LiveFeedVideo[] {
  const clampedLimit = Math.min(Math.max(Math.trunc(limit) || 15, 1), 15);
  const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
  const seen = new Set<string>();
  const videos: LiveFeedVideo[] = [];

  for (const match of xml.matchAll(entryRegex)) {
    const block = match[1] ?? "";
    const id = block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1]?.trim();
    if (!id || seen.has(id)) continue;

    const linkHref = block.match(/<link[^>]+href="([^"]+)"/)?.[1] ?? "";
    if (linkHref.includes("/shorts/")) continue;

    const rawTitle = block.match(/<title>([\s\S]*?)<\/title>/)?.[1]?.trim() ?? "";
    if (!rawTitle) continue;

    const publishedAt = block.match(/<published>([^<]+)<\/published>/)?.[1]?.trim();
    const viewsRaw = block.match(/<media:statistics[^>]+views="(\d+)"/)?.[1];
    const views = viewsRaw ? Number(viewsRaw) : undefined;

    const title = cleanVideoTitle(rawTitle);
    const category = deriveLiveCategory(title);

    seen.add(id);
    videos.push({
      id,
      title,
      publishedAt,
      thumbnail: `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`,
      category,
      views,
    });
  }

  videos.sort((a, b) => {
    const timeA = a.publishedAt ? Date.parse(a.publishedAt) : 0;
    const timeB = b.publishedAt ? Date.parse(b.publishedAt) : 0;
    return timeB - timeA;
  });

  return videos.slice(0, clampedLimit);
}

const fullDateFormatter = new Intl.DateTimeFormat("es-CL", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

const relativeDateFormatter = new Intl.RelativeTimeFormat("es-CL", {
  numeric: "auto",
});

export function formatLiveDate(iso?: string): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return fullDateFormatter.format(date);
}

export function formatRelativeLiveDate(iso?: string, now = Date.now()): string | null {
  if (!iso) return null;
  const timestamp = Date.parse(iso);
  if (Number.isNaN(timestamp)) return null;

  const diffSeconds = Math.round((timestamp - now) / 1000);
  const absSeconds = Math.abs(diffSeconds);

  if (absSeconds < 3600) {
    const minutes = Math.round(diffSeconds / 60);
    return relativeDateFormatter.format(minutes === 0 ? -1 : minutes, "minute");
  }
  if (absSeconds < 86400) {
    return relativeDateFormatter.format(Math.round(diffSeconds / 3600), "hour");
  }
  const diffDays = Math.round(diffSeconds / 86400);
  if (Math.abs(diffDays) <= 30) {
    return relativeDateFormatter.format(diffDays, "day");
  }
  return formatLiveDate(iso);
}

export function isRecentVideo(iso?: string, days = 7, now = Date.now()): boolean {
  if (!iso) return false;
  const timestamp = Date.parse(iso);
  if (Number.isNaN(timestamp)) return false;
  const diffMs = now - timestamp;
  return diffMs >= 0 && diffMs <= days * 86400 * 1000;
}

const numberFormatter = new Intl.NumberFormat("es-CL");

export function formatViews(views?: number): string | null {
  if (typeof views !== "number" || !Number.isFinite(views) || views < 0) return null;
  return `${numberFormatter.format(views)} ${views === 1 ? "vista" : "vistas"}`;
}

/**
 * Selecciona como video principal (destacado) el que tiene más vistas
 * (en empate gana el más reciente) y ordena el resto del más nuevo al más antiguo.
 */
export function selectFeaturedByViews(videos: LiveFeedVideo[]): {
  featured: LiveFeedVideo | null;
  rest: LiveFeedVideo[];
  ordered: LiveFeedVideo[];
} {
  if (videos.length === 0) {
    return { featured: null, rest: [], ordered: [] };
  }

  const byNewest = [...videos].sort((a, b) => {
    const timeA = a.publishedAt ? Date.parse(a.publishedAt) : 0;
    const timeB = b.publishedAt ? Date.parse(b.publishedAt) : 0;
    return timeB - timeA;
  });

  let bestIndex = 0;
  for (let i = 1; i < byNewest.length; i += 1) {
    const current = byNewest[i];
    const best = byNewest[bestIndex];
    if (!current || !best) continue;
    const currentViews = current.views ?? -1;
    const bestViews = best.views ?? -1;
    if (currentViews > bestViews) {
      bestIndex = i;
    }
  }

  const featured = byNewest[bestIndex] ?? null;
  const rest = byNewest.filter((_, index) => index !== bestIndex);
  const ordered = featured ? [featured, ...rest] : rest;
  return { featured, rest, ordered };
}
