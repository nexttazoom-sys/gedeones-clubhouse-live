export const FACEBOOK_CONFIG = {
  pageId: "100057615362219",
  pageUrl: "https://www.facebook.com/profile.php?id=100057615362219",
  albumsUrl: "https://www.facebook.com/profile.php?id=100057615362219&sk=photos_albums",
  albumsCount: 4, // últimos álbumes a mostrar
  refreshMinutes: 15, // cada cuánto se revisa si hay un álbum nuevo
  photosPerPage: 24, // fotos por tanda dentro del visor de un álbum
  graphVersion: "v27.0", // versión estable vigente de Meta Graph API
} as const;
