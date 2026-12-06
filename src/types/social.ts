export type InstagramPostKind = "reel" | "carousel" | "image";

export type InstagramTokenStatus =
  | "ok"
  | "expiring"
  | "invalid"
  | "rate_limited"
  | "unconfigured";

export interface InstagramSlide {
  type: "image" | "video";
  url: string;
  thumbnail?: string | undefined;
}

export interface InstagramPost {
  id: string;
  shortcode?: string | undefined;
  kind: InstagramPostKind;
  caption: string; // texto plano, puede ser ""
  permalink: string; // enlace oficial a la publicación (solo para el botón secundario del visor)
  timestamp: string; // ISO
  thumbnail: string; // imagen de portada
  videoUrl?: string | undefined; // solo reels
  slides?: InstagramSlide[] | undefined; // solo carruseles
}

export interface InstagramProfile {
  username: string;
  followersCount?: number | undefined;
  profilePictureUrl?: string | undefined;
}

export interface InstagramFeedResponse {
  configured: boolean;
  error?: boolean | undefined;
  tokenError?: boolean | undefined;
  tokenStatus?: InstagramTokenStatus | undefined;
  profile: InstagramProfile | null;
  posts: InstagramPost[];
  fetchedAt: string;
  stale: boolean;
}

export interface InstagramFreshMediaResponse {
  found: boolean;
  id: string;
  shortcode?: string | undefined;
  permalink?: string | undefined;
  thumbnail?: string | undefined;
  videoUrl?: string | undefined;
  slides?: InstagramSlide[] | undefined;
  fetchedAt: string;
  error?: boolean | undefined;
}

export interface InstagramHealthResponse {
  configured: boolean;
  provider: "meta" | "behold";
  tokenStatus: InstagramTokenStatus;
  tokenRefreshedAt: string | null;
  lastFetchAt: string | null;
  lastSuccessAt: string | null;
  stale: boolean;
  postsCount: number;
  newestTimestamp: string | null;
  newestPermalink: string | null;
  newestHasMedia: boolean;
  newestKind: InstagramPostKind | null;
}
