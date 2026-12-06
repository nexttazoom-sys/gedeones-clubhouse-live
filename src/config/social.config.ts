import { AUTO_REFRESH_MINUTES } from "@/config/autoRefresh.config";
import { CONTACT } from "@/config/site";
import type { InstagramPostKind } from "@/types/social";

export const SOCIAL_CONFIG = {
  instagramHandle: "academiagedeones",
  instagramUrl: CONTACT.instagramUrl,
  tiktokUrl: CONTACT.tiktokUrl,
  youtubeUrl: CONTACT.youtubeUrl,
  whatsappUrl: CONTACT.whatsappUrl,
  includeTypes: ["reel", "carousel", "image"] as InstagramPostKind[], // incluye reels, carruseles y fotos simples para no omitir publicaciones nuevas
  maxItems: 9, // Home: 1 destacado + 8
  galleryInitialCount: 9, // /galeria: publicaciones visibles bajo la destacada (mínimo 9)
  galleryStep: 6, // /galeria: cuántas más se cargan con "Ver más"
  galleryMaxItems: 25, // tope que entrega la API en una sola petición
  refreshMinutes: AUTO_REFRESH_MINUTES,
  newBadgeDays: 7,
  // Proveedor del feed: "meta" (oficial directo a Meta Graph API, hasta 25 publicaciones cada 5 min;
  // si aún no existe INSTAGRAM_ACCESS_TOKEN en Secrets, usa beholdFeedUrl como respaldo temporal).
  provider: "meta" as "meta" | "behold",
  beholdFeedUrl: "https://feeds.behold.so/AzkOjxwgUaYjthhOYMy8", // respaldo temporal mientras se carga INSTAGRAM_ACCESS_TOKEN en Secrets
};
