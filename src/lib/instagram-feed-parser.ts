import type {
  InstagramPost,
  InstagramPostKind,
  InstagramProfile,
  InstagramSlide,
  InstagramTokenStatus,
} from "@/types/social";

export type InstagramPortalFilter = "all" | "reel" | "carousel";

export const MAX_STALE_CACHE_MS = 60 * 60 * 1000; // 60 minutos máximo sirviendo caché obsoleta ante fallos
export const FRESH_MEDIA_CACHE_MS = 2 * 60 * 1000; // 2 minutos máximo para enlaces frescos de visor
export const TOKEN_EXPIRING_WINDOW_DAYS = 7;
export const LONG_LIVED_TOKEN_LIFETIME_DAYS = 60;

const STRICT_INSTAGRAM_PERMALINK_REGEX =
  /^https:\/\/www\.instagram\.com\/(reel|p|tv)\/([A-Za-z0-9_-]+)\/?$/;
const NUMERIC_ID_REGEX = /^\d{5,30}$/;

export function isValidNumericMediaId(value: unknown): value is string {
  return typeof value === "string" && NUMERIC_ID_REGEX.test(value.trim());
}

export function extractInstagramShortcode(
  permalink?: string | null,
): { segment: "reel" | "p" | "tv"; shortcode: string } | null {
  if (!permalink || typeof permalink !== "string") return null;
  const match = permalink.trim().match(STRICT_INSTAGRAM_PERMALINK_REGEX);
  if (!match) return null;
  const [, segment, shortcode] = match;
  if (!segment || !shortcode) return null;
  return {
    segment: segment as "reel" | "p" | "tv",
    shortcode,
  };
}

export function buildInstagramEmbedUrl(permalink?: string | null): string | null {
  const parsed = extractInstagramShortcode(permalink);
  if (!parsed) return null;
  return `https://www.instagram.com/${parsed.segment}/${parsed.shortcode}/embed/`;
}

export function decodeInstagramOeTimestamp(
  urlStr?: string | null,
  nowMs = Date.now(),
): { hex: string; expiresAt: string; expired: boolean } | null {
  if (!urlStr || typeof urlStr !== "string") return null;
  try {
    const parsed = new URL(urlStr);
    const oe = parsed.searchParams.get("oe");
    if (!oe || !/^[0-9a-fA-F]{6,12}$/.test(oe)) return null;
    const unixSec = Number.parseInt(oe, 16);
    if (!Number.isFinite(unixSec) || unixSec <= 0) return null;
    const expMs = unixSec * 1000;
    return {
      hex: oe,
      expiresAt: new Date(expMs).toISOString(),
      expired: expMs <= nowMs,
    };
  } catch {
    return null;
  }
}

export function isStaleCacheUsable(
  lastSuccessAtMs: number | null,
  nowMs = Date.now(),
  maxStaleMs = MAX_STALE_CACHE_MS,
): boolean {
  if (lastSuccessAtMs === null || !Number.isFinite(lastSuccessAtMs)) return false;
  return nowMs - lastSuccessAtMs <= maxStaleMs;
}

export function evaluateTokenStatus(params: {
  hasToken: boolean;
  refreshedAt?: string | null;
  lastErrorStatus?: number | null;
  lastErrorCode?: number | null;
  nowMs?: number;
}): InstagramTokenStatus {
  if (!params.hasToken) return "unconfigured";
  if (
    params.lastErrorStatus === 401 ||
    params.lastErrorCode === 190 ||
    params.lastErrorCode === 102
  ) {
    return "invalid";
  }
  if (
    params.lastErrorStatus === 429 ||
    params.lastErrorCode === 4 ||
    params.lastErrorCode === 17 ||
    params.lastErrorCode === 32 ||
    params.lastErrorCode === 613
  ) {
    return "rate_limited";
  }
  if (params.refreshedAt) {
    const refreshedMs = Date.parse(params.refreshedAt);
    const nowMs = params.nowMs ?? Date.now();
    if (Number.isFinite(refreshedMs)) {
      const ageDays = (nowMs - refreshedMs) / (24 * 60 * 60 * 1000);
      if (LONG_LIVED_TOKEN_LIFETIME_DAYS - ageDays <= TOKEN_EXPIRING_WINDOW_DAYS) {
        return "expiring";
      }
    }
  }
  return "ok";
}

export const INSTAGRAM_FILTER_OPTIONS: { value: InstagramPortalFilter; label: string }[] = [
  { value: "all", label: "Todo" },
  { value: "reel", label: "Reels" },
  { value: "carousel", label: "Carruseles" },
];

export const ALLOWED_INSTAGRAM_TYPES = new Set<InstagramPostKind>(["reel", "carousel", "image"]);

export interface MetaMediaChild {
  media_type?: string | undefined;
  media_url?: string | undefined;
  thumbnail_url?: string | undefined;
}

export interface MetaMediaItem {
  id?: string | undefined;
  caption?: string | undefined;
  media_type?: string | undefined;
  media_product_type?: string | undefined;
  media_url?: string | undefined;
  thumbnail_url?: string | undefined;
  permalink?: string | undefined;
  timestamp?: string | undefined;
  children?: { data?: MetaMediaChild[] | undefined } | undefined;
}

export interface MetaProfilePayload {
  username?: string | undefined;
  followers_count?: number | undefined;
  profile_picture_url?: string | undefined;
}

export function sanitizeIncludeTypes(input?: readonly string[]): InstagramPostKind[] {
  if (!input || input.length === 0) return ["reel", "carousel"];
  const valid: InstagramPostKind[] = [];
  for (const item of input) {
    if (ALLOWED_INSTAGRAM_TYPES.has(item as InstagramPostKind)) {
      const typed = item as InstagramPostKind;
      if (!valid.includes(typed)) valid.push(typed);
    }
  }
  return valid.length > 0 ? valid : ["reel", "carousel"];
}

export function clampInstagramLimit(limit?: number, max = 25): number {
  if (typeof limit !== "number" || !Number.isFinite(limit)) return max;
  return Math.min(Math.max(Math.trunc(limit), 1), max);
}

export function normalizeMetaProfile(raw?: MetaProfilePayload | null): InstagramProfile | null {
  if (!raw?.username) return null;
  const profile: InstagramProfile = {
    username: raw.username.replace(/^@/, ""),
  };
  if (typeof raw.followers_count === "number" && Number.isFinite(raw.followers_count)) {
    profile.followersCount = raw.followers_count;
  }
  if (typeof raw.profile_picture_url === "string" && raw.profile_picture_url.length > 0) {
    profile.profilePictureUrl = raw.profile_picture_url;
  }
  return profile;
}

export function normalizeMetaMediaItem(raw: MetaMediaItem): InstagramPost | null {
  if (!raw.id || !raw.permalink || !raw.timestamp) return null;
  // Descarta stories u otros productos no admitidos
  if (raw.media_product_type === "STORY") return null;

  const caption = typeof raw.caption === "string" ? raw.caption.trim() : "";
  const shortcode = extractInstagramShortcode(raw.permalink)?.shortcode;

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
    const rawChildren = raw.children?.data ?? [];
    const slides: InstagramSlide[] = [];
    for (const child of rawChildren) {
      if (!child.media_url) continue;
      const isVideo = child.media_type === "VIDEO";
      const slide: InstagramSlide = {
        type: isVideo ? "video" : "image",
        url: child.media_url,
      };
      if (child.thumbnail_url) slide.thumbnail = child.thumbnail_url;
      slides.push(slide);
    }

    const firstSlide = slides[0];
    const thumbnail =
      firstSlide?.thumbnail ??
      (firstSlide?.type === "image" ? firstSlide.url : undefined) ??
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

export function normalizeMetaFeed(
  items: readonly MetaMediaItem[],
  includeTypes: readonly InstagramPostKind[],
  limit = 25,
): InstagramPost[] {
  const allowed = new Set(sanitizeIncludeTypes(includeTypes));
  const seen = new Set<string>();
  const posts: InstagramPost[] = [];

  for (const raw of items) {
    const post = normalizeMetaMediaItem(raw);
    if (!post || seen.has(post.id) || !allowed.has(post.kind)) continue;
    seen.add(post.id);
    posts.push(post);
  }

  posts.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
  return posts.slice(0, clampInstagramLimit(limit));
}

type BeholdChild = {
  mediaType?: string | null;
  mediaUrl?: string | null;
  thumbnailUrl?: string | null;
  sizes?: { large?: { mediaUrl?: string | null }; medium?: { mediaUrl?: string | null } };
};

type BeholdItem = {
  id?: string;
  caption?: string | null;
  prunedCaption?: string | null;
  mediaType?: string | null;
  isReel?: boolean;
  mediaUrl?: string | null;
  thumbnailUrl?: string | null;
  permalink?: string;
  timestamp?: string;
  sizes?: { large?: { mediaUrl?: string | null }; medium?: { mediaUrl?: string | null } };
  children?: BeholdChild[];
};

type BeholdPayload =
  | BeholdItem[]
  | {
      username?: string;
      followersCount?: number;
      profilePictureUrl?: string;
      posts?: BeholdItem[];
    };

/** Adapta una respuesta JSON pública de Behold al formato normalizado InstagramPost. */
export function normalizeBeholdFeed(
  payload: unknown,
  includeTypes: readonly InstagramPostKind[],
  limit = 25,
): { profile: InstagramProfile | null; posts: InstagramPost[] } {
  if (!payload || typeof payload !== "object") {
    return { profile: null, posts: [] };
  }

  const typed = payload as BeholdPayload;
  const rawItems = Array.isArray(typed) ? typed : (typed.posts ?? []);
  const profile: InstagramProfile | null =
    !Array.isArray(typed) && typed.username
      ? {
          username: typed.username.replace(/^@/, ""),
          followersCount:
            typeof typed.followersCount === "number" ? typed.followersCount : undefined,
          profilePictureUrl: typed.profilePictureUrl,
        }
      : null;

  const allowed = new Set(sanitizeIncludeTypes(includeTypes));
  const posts: InstagramPost[] = [];

  for (const item of rawItems) {
    if (!item.id || !item.permalink || !item.timestamp) continue;
    const caption = (item.caption ?? item.prunedCaption ?? "").trim();
    const shortcode = extractInstagramShortcode(item.permalink)?.shortcode;
    const cover =
      item.sizes?.large?.mediaUrl ??
      item.sizes?.medium?.mediaUrl ??
      item.thumbnailUrl ??
      item.mediaUrl ??
      undefined;

    if (item.isReel || item.mediaType === "VIDEO") {
      if (!cover) continue;
      if (!allowed.has("reel")) continue;
      const cleanVideoUrl =
        typeof item.mediaUrl === "string" && item.mediaUrl.startsWith("https://")
          ? item.mediaUrl
          : undefined;
      const post: InstagramPost = {
        id: item.id,
        kind: "reel",
        caption,
        permalink: item.permalink,
        timestamp: item.timestamp,
        thumbnail: cover,
      };
      if (shortcode) post.shortcode = shortcode;
      if (cleanVideoUrl) post.videoUrl = cleanVideoUrl;
      posts.push(post);
      continue;
    }

    if (item.mediaType === "CAROUSEL_ALBUM") {
      if (!allowed.has("carousel")) continue;
      const slides: InstagramSlide[] = (item.children ?? [])
        .map((child): InstagramSlide | null => {
          const isVideo = child.mediaType === "VIDEO";
          const slideThumb =
            child.sizes?.large?.mediaUrl ??
            child.sizes?.medium?.mediaUrl ??
            child.thumbnailUrl ??
            undefined;
          const cleanMediaUrl =
            typeof child.mediaUrl === "string" && child.mediaUrl.startsWith("https://")
              ? child.mediaUrl
              : undefined;
          if (isVideo && !cleanMediaUrl) {
            if (!slideThumb) return null;
            return { type: "image", url: slideThumb, thumbnail: slideThumb };
          }
          const url = isVideo
            ? cleanMediaUrl
            : (child.sizes?.large?.mediaUrl ?? child.sizes?.medium?.mediaUrl ?? cleanMediaUrl);
          if (!url) return null;
          const slide: InstagramSlide = {
            type: isVideo ? "video" : "image",
            url,
          };
          if (slideThumb) slide.thumbnail = slideThumb;
          return slide;
        })
        .filter((s): s is InstagramSlide => s !== null);
      const thumb = cover ?? slides[0]?.thumbnail ?? slides[0]?.url;
      if (!thumb) continue;
      const post: InstagramPost = {
        id: item.id,
        kind: "carousel",
        caption,
        permalink: item.permalink,
        timestamp: item.timestamp,
        thumbnail: thumb,
        slides: slides.length > 0 ? slides : [{ type: "image", url: thumb }],
      };
      if (shortcode) post.shortcode = shortcode;
      posts.push(post);
      continue;
    }

    if (item.mediaType === "IMAGE" && cover && allowed.has("image")) {
      const post: InstagramPost = {
        id: item.id,
        kind: "image",
        caption,
        permalink: item.permalink,
        timestamp: item.timestamp,
        thumbnail: cover,
      };
      if (shortcode) post.shortcode = shortcode;
      posts.push(post);
    }
  }

  posts.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
  return { profile, posts: posts.slice(0, clampInstagramLimit(limit)) };
}

/** Separa texto plano en fragmentos normales y hashtags/@menciones (sin HTML). */
export function tokenizeCaption(caption: string): { text: string; highlight: boolean }[] {
  if (!caption) return [];
  const regex = /([#@][\p{L}\p{N}_.]+)/gu;
  const parts: { text: string; highlight: boolean }[] = [];
  let lastIndex = 0;

  for (const match of caption.matchAll(regex)) {
    const start = match.index ?? 0;
    const token = match[0];
    if (start > lastIndex) {
      parts.push({ text: caption.slice(lastIndex, start), highlight: false });
    }
    parts.push({ text: token, highlight: true });
    lastIndex = start + token.length;
  }

  if (lastIndex < caption.length) {
    parts.push({ text: caption.slice(lastIndex), highlight: false });
  }

  return parts;
}

export function buildPostAlt(post: Pick<InstagramPost, "caption" | "kind">): string {
  const clean = post.caption.replace(/\s+/g, " ").trim();
  if (!clean) return "Publicación de Instagram de Gedeones";
  const excerpt = clean.length > 90 ? `${clean.slice(0, 87).trimEnd()}…` : clean;
  return excerpt;
}

export function buildPostAriaLabel(post: Pick<InstagramPost, "caption" | "kind">): string {
  const kindLabel =
    post.kind === "reel" ? "reel" : post.kind === "carousel" ? "carrusel" : "publicación";
  const clean = post.caption.replace(/\s+/g, " ").trim();
  const excerpt = clean
    ? clean.length > 70
      ? `${clean.slice(0, 67).trimEnd()}…`
      : clean
    : "Publicación de Instagram de Gedeones";
  return `Ver ${kindLabel}: ${excerpt}`;
}

const relativeFormatter = new Intl.RelativeTimeFormat("es-CL", { numeric: "auto" });
const fullDateFormatter = new Intl.DateTimeFormat("es-CL", {
  day: "numeric",
  month: "long",
  year: "numeric",
});
const followersFormatter = new Intl.NumberFormat("es-CL");

export function formatRelativePostDate(iso?: string, now = Date.now()): string | null {
  if (!iso) return null;
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return null;

  const diffSeconds = Math.round((ts - now) / 1000);
  const absSeconds = Math.abs(diffSeconds);

  if (absSeconds < 3600) {
    const mins = Math.round(diffSeconds / 60);
    return relativeFormatter.format(mins === 0 ? -1 : mins, "minute");
  }
  if (absSeconds < 86400) {
    return relativeFormatter.format(Math.round(diffSeconds / 3600), "hour");
  }
  const diffDays = Math.round(diffSeconds / 86400);
  if (Math.abs(diffDays) <= 30) {
    return relativeFormatter.format(diffDays, "day");
  }
  return fullDateFormatter.format(new Date(ts));
}

export function formatFollowers(count?: number): string | null {
  if (typeof count !== "number" || !Number.isFinite(count) || count < 0) return null;
  return `${followersFormatter.format(count)} seguidores`;
}

export function isRecentPost(iso?: string, days = 7, now = Date.now()): boolean {
  if (!iso) return false;
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return false;
  const diff = now - ts;
  return diff >= 0 && diff <= days * 86400 * 1000;
}
