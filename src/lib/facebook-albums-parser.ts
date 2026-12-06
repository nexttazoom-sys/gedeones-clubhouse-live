export type FacebookAlbum = {
  id: string;
  name: string;
  description?: string;
  createdTime: string;
  count: number;
  link: string;
  cover?: string;
};

export type FacebookAlbumPhoto = {
  id: string;
  caption?: string;
  thumb: string;
  full: string;
  width?: number;
  height?: number;
};

export type FacebookAlbumsResponse = {
  configured: boolean;
  albums: FacebookAlbum[];
  fetchedAt?: string;
  stale?: boolean;
  error?: boolean;
  tokenError?: boolean;
};

export type FacebookAlbumPhotosResponse = {
  configured: boolean;
  photos: FacebookAlbumPhoto[];
  nextCursor: string | null;
  fetchedAt?: string;
  stale?: boolean;
  error?: boolean;
  tokenError?: boolean;
  notFound?: boolean;
};

export type RawGraphImage = {
  source?: string;
  width?: number;
  height?: number;
};

export type RawGraphAlbum = {
  id?: string;
  name?: string;
  description?: string;
  created_time?: string;
  updated_time?: string;
  count?: number;
  type?: string;
  link?: string;
  cover_photo?: {
    id?: string;
    picture?: string;
    images?: RawGraphImage[];
  };
};

export type RawGraphPhoto = {
  id?: string;
  name?: string;
  created_time?: string;
  width?: number;
  height?: number;
  images?: RawGraphImage[];
};

const EXCLUDED_ALBUM_TYPES = new Set([
  "profile",
  "cover",
  "wall",
  "mobile",
  "app",
]);

const EXCLUDED_ALBUM_NAMES = new Set([
  "fotos de perfil",
  "profile pictures",
  "fotos de portada",
  "cover photos",
  "fotos de la biografía",
  "fotos de la biografia",
  "timeline photos",
  "subidas desde el celular",
  "subidas con el celular",
  "subidas desde el móvil",
  "subidas desde el movil",
  "mobile uploads",
  "instagram photos",
  "fotos de instagram",
]);

const NUMERIC_ID_REGEX = /^\d{5,30}$/;
const SAFE_CURSOR_REGEX = /^[A-Za-z0-9._=-]{1,256}$/;

export function clampAlbumsLimit(raw: unknown, fallback = 4): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(12, Math.max(1, Math.trunc(n)));
}

export function isValidNumericAlbumId(value: unknown): value is string {
  return typeof value === "string" && NUMERIC_ID_REGEX.test(value.trim());
}

export function isValidPagingCursor(value: unknown): value is string {
  return typeof value === "string" && SAFE_CURSOR_REGEX.test(value.trim());
}

export function isSystemFacebookAlbum(raw: RawGraphAlbum): boolean {
  const type = (raw.type ?? "").trim().toLowerCase();
  if (type && EXCLUDED_ALBUM_TYPES.has(type)) return true;

  const name = (raw.name ?? "").trim().toLowerCase();
  if (name && EXCLUDED_ALBUM_NAMES.has(name)) return true;

  return false;
}

export function pickMidSizeImage(
  images?: RawGraphImage[],
  fallbackPicture?: string,
  targetMin = 720,
  targetMax = 1080,
): string | undefined {
  const valid = (images ?? []).filter(
    (img): img is Required<Pick<RawGraphImage, "source">> & RawGraphImage =>
      typeof img.source === "string" && img.source.startsWith("https://"),
  );
  if (valid.length === 0) {
    return typeof fallbackPicture === "string" && fallbackPicture.startsWith("https://")
      ? fallbackPicture
      : undefined;
  }

  const inRange = valid
    .filter((img) => {
      const w = img.width ?? 0;
      return w >= targetMin && w <= targetMax;
    })
    .sort((a, b) => (b.width ?? 0) - (a.width ?? 0));

  if (inRange[0]) return inRange[0].source;

  const sortedByWidth = [...valid].sort((a, b) => (a.width ?? 0) - (b.width ?? 0));
  const closestAbove = sortedByWidth.find((img) => (img.width ?? 0) >= targetMin);
  return closestAbove?.source ?? sortedByWidth[sortedByWidth.length - 1]?.source;
}

export function pickLargestImage(images?: RawGraphImage[]): RawGraphImage | undefined {
  const valid = (images ?? []).filter(
    (img) => typeof img.source === "string" && img.source.startsWith("https://"),
  );
  if (valid.length === 0) return undefined;
  return [...valid].sort((a, b) => (b.width ?? 0) - (a.width ?? 0))[0];
}

export function normalizeFacebookAlbums(
  rawList: RawGraphAlbum[],
  limit = 4,
): FacebookAlbum[] {
  const normalized: FacebookAlbum[] = [];

  for (const raw of rawList) {
    if (!isValidNumericAlbumId(raw.id)) continue;
    const count = typeof raw.count === "number" ? raw.count : Number(raw.count ?? 0);
    if (!Number.isFinite(count) || count <= 0) continue;
    if (isSystemFacebookAlbum(raw)) continue;

    const name = (raw.name ?? "").trim();
    if (!name) continue;

    const createdTime =
      typeof raw.created_time === "string" && raw.created_time
        ? raw.created_time
        : typeof raw.updated_time === "string" && raw.updated_time
          ? raw.updated_time
          : "";
    if (!createdTime) continue;

    const link =
      typeof raw.link === "string" && raw.link.startsWith("https://")
        ? raw.link
        : `https://www.facebook.com/media/set/?set=a.${raw.id}`;

    const cover = pickMidSizeImage(raw.cover_photo?.images, raw.cover_photo?.picture);
    const description = (raw.description ?? "").trim();

    const item: FacebookAlbum = {
      id: raw.id,
      name,
      createdTime,
      count: Math.trunc(count),
      link,
    };
    if (description) item.description = description;
    if (cover) item.cover = cover;
    normalized.push(item);
  }

  normalized.sort((a, b) => Date.parse(b.createdTime) - Date.parse(a.createdTime));
  return normalized.slice(0, clampAlbumsLimit(limit));
}

export function normalizeFacebookPhotos(rawList: RawGraphPhoto[]): FacebookAlbumPhoto[] {
  const out: FacebookAlbumPhoto[] = [];

  for (const raw of rawList) {
    if (!raw.id) continue;
    const largest = pickLargestImage(raw.images);
    if (!largest?.source) continue;

    const thumb = pickMidSizeImage(raw.images, largest.source, 480, 800) ?? largest.source;
    const caption = (raw.name ?? "").trim();

    const photo: FacebookAlbumPhoto = {
      id: String(raw.id),
      thumb,
      full: largest.source,
    };
    if (caption) photo.caption = caption;
    const w = raw.width ?? largest.width;
    const h = raw.height ?? largest.height;
    if (typeof w === "number" && w > 0) photo.width = w;
    if (typeof h === "number" && h > 0) photo.height = h;
    out.push(photo);
  }

  return out;
}

export function isMetaAuthError(status: number, body: unknown): { isAuthError: boolean; code?: number } {
  const errObj =
    body && typeof body === "object" && "error" in body
      ? (body as { error?: { code?: number; type?: string } }).error
      : undefined;
  const code = typeof errObj?.code === "number" ? errObj.code : undefined;
  const isAuthError =
    status === 401 ||
    code === 190 ||
    code === 102 ||
    errObj?.type === "OAuthException";

  return code !== undefined ? { isAuthError, code } : { isAuthError };
}

export function isRecentAlbum(createdTime: string, now = new Date()): boolean {
  const ts = Date.parse(createdTime);
  if (!Number.isFinite(ts)) return false;
  const diffMs = now.getTime() - ts;
  return diffMs >= 0 && diffMs < 7 * 24 * 60 * 60 * 1000;
}

export function formatAlbumDateEsCL(createdTime: string): string {
  const ts = Date.parse(createdTime);
  if (!Number.isFinite(ts)) return "";
  try {
    return new Intl.DateTimeFormat("es-CL", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date(ts));
  } catch {
    return createdTime.slice(0, 10);
  }
}
