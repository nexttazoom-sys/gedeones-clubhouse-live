import { AUTO_REFRESH_MINUTES } from "@/config/autoRefresh.config";

export const LIVE_CONFIG = {
  channelHandle: "@academiagedeones",
  channelId: "UCcgT1OgA6BzaZC73Ols_Wig",
  channelUrl: "https://www.youtube.com/@academiagedeones",
  gridInitialCount: 6, // mínimo de tarjetas pequeñas visibles bajo el principal
  gridStep: 6, // cuántas más se cargan con "Ver más"
  maxVideos: 15,
  refreshMinutes: AUTO_REFRESH_MINUTES, // cada cuánto se revisa si hay video nuevo mientras la página está abierta
  newBadgeDays: 7,
} as const;
