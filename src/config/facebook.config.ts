import { AUTO_REFRESH_MINUTES } from "@/config/autoRefresh.config";

export const FACEBOOK_CONFIG = {
  pageId: "100057615362219",
  pageUrl: "https://www.facebook.com/profile.php?id=100057615362219",
  albumsUrl: "https://www.facebook.com/profile.php?id=100057615362219&sk=photos_albums",
  albumsCount: 4, // últimos álbumes a mostrar (modo "meta")
  refreshMinutes: AUTO_REFRESH_MINUTES, // cada cuánto se revisa si hay un álbum nuevo
  photosPerPage: 24, // fotos por tanda dentro del visor de un álbum
  graphVersion: "v27.0", // versión estable vigente de Meta Graph API
  // Proveedor: "meta" (oficial con FACEBOOK_PAGE_ACCESS_TOKEN) o "sociablekit" (sin tokens ni developers.facebook.com)
  provider: "sociablekit" as "meta" | "sociablekit",
  // URL pública del iframe de SociableKIT para Academia Gedeones (#25734071)
  sociablekitEmbedUrl:
    "https://widgets.sociablekit.com/facebook-photo-album-single/iframe/25734071",
} as const;

export function isValidSociableKitUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return (
      parsed.protocol === "https:" &&
      (parsed.hostname === "widgets.sociablekit.com" ||
        parsed.hostname.endsWith(".sociablekit.com"))
    );
  } catch {
    return false;
  }
}
