export const AUTO_REFRESH_MINUTES = 5;
export const AUTO_REFRESH_MS = AUTO_REFRESH_MINUTES * 60 * 1000;
// Un poco menor que el intervalo, para que al volver a la pestaña no se pida de más.
export const AUTO_REFRESH_STALE_MS = 4 * 60 * 1000;
// Caché en memoria del servidor (< 5 min): 240 s por defecto; se puede ajustar vía CACHE_TTL_SECONDS.
export const DEFAULT_SERVER_CACHE_TTL_SECONDS = 240;

export function resolveServerCacheTtlMs(rawSeconds?: string): number {
  const parsed = Number(rawSeconds);
  const seconds =
    Number.isFinite(parsed) && parsed >= 10 && parsed <= 3600
      ? Math.trunc(parsed)
      : DEFAULT_SERVER_CACHE_TTL_SECONDS;
  return seconds * 1000;
}
