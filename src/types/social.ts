export type InstagramPostKind = "reel" | "carousel" | "image";

export interface InstagramSlide {
  type: "image" | "video";
  url: string;
  thumbnail?: string | undefined;
}

export interface InstagramPost {
  id: string;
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
  profile: InstagramProfile | null;
  posts: InstagramPost[];
  fetchedAt: string;
  stale: boolean;
}
