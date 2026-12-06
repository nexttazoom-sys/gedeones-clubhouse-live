import type {
  InstagramPost,
  InstagramPostKind,
  InstagramProfile,
  InstagramSlide,
} from "@/types/social";

export type InstagramPortalFilter = "all" | "reel" | "carousel";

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

export function buildInstagramEmbedUrl(permalink: string): string | null {
  const match = permalink
    .trim()
    .match(/^https:\/\/(?:www\.)?instagram\.com\/(reel|p|tv)\/([A-Za-z0-9_-]{4,64})\/?(?:\?.*)?$/i);
  if (!match) return null;
  const [, kind, shortcode] = match;
  if (!kind || !shortcode) return null;
  return `https://www.instagram.com/${kind.toLowerCase()}/${shortcode}/embed/`;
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
    const cover =
      item.sizes?.large?.mediaUrl ??
      item.sizes?.medium?.mediaUrl ??
      item.thumbnailUrl ??
      item.mediaUrl;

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
      posts.push({
        id: item.id,
        kind: "carousel",
        caption,
        permalink: item.permalink,
        timestamp: item.timestamp,
        thumbnail: thumb,
        slides: slides.length > 0 ? slides : [{ type: "image", url: thumb }],
      });
      continue;
    }

    if (item.mediaType === "IMAGE" && cover && allowed.has("image")) {
      posts.push({
        id: item.id,
        kind: "image",
        caption,
        permalink: item.permalink,
        timestamp: item.timestamp,
        thumbnail: cover,
      });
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
