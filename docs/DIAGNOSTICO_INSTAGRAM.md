# Diagnóstico con evidencia — Portal de Instagram (`/galeria` y `/`)

**Fecha de inspección:** 2026-12-06 18:34 UTC (`15:34` hora de Chile)  
**Rama:** `fix/instagram-reel-y-actualizacion`  
**Perfil oficial:** `https://www.instagram.com/academiagedeones`

---

## 1. Respuesta real del feed configurado (Paso 4.1)

En `src/config/social.config.ts`, el proveedor activo es **`provider: "behold"`** apuntando al feed público `https://feeds.behold.so/AzkOjxwgUaYjthhOYMy8`.  
Las Edge Functions de Supabase (`instagram-feed`, `facebook-albums`, `youtube-feed`) devolvieron `HTTP 404 NOT_FOUND` (no están desplegadas en Supabase Edge; la aplicación usa las funciones de servidor de TanStack Start + Behold).

### Metadatos del feed Behold en vivo
- **HTTP:** `200 OK`
- **Encabezado `Cache-Control`:** `public, max-age=10, s-maxage=10`
- **Usuario:** `academiagedeones` · **Seguidores:** `219`
- **Cantidad de publicaciones devueltas:** `6` *(el plan gratuito de Behold entrega hasta 6 publicaciones)*

### Detalle de las 6 publicaciones recibidas (con decodificación de `oe` hexadecimal → fecha Unix)

| # | `id` | `mediaType` (API) | Tipo normalizado | `timestamp` (UTC) | `permalink` | `mediaUrl` presente | Vencimiento `oe` (`mediaUrl` / `thumbnailUrl`) | Estado HTTP `mediaUrl` | ¿Aparecía en el sitio antes? |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `18419480203088709` | `VIDEO` | `reel` | `2026-12-05T16:29:18Z` | `/reel/DgktZsJx8rI/` | **NO (`null`)** | `thumb`: `6B1B4A1B` → `2026-12-11T00:55:55Z` (vigente) | N/A (`null`) | Sí (destacada, **pero sin video**) |
| 2 | `17914797750667048` | `CAROUSEL_ALBUM` (9) | `carousel` | `2026-12-04T18:19:14Z` | `/p/DgiVQccmBjd/` | Sí | `6B1AE7F4` → `2026-12-10T17:57:08Z` (vigente) | `200 image/jpeg` | Sí |
| 3 | `18052308038819602` | `IMAGE` | `image` | `2026-12-04T00:24:02Z` | `/p/DggaNK0xKHS/` | Sí | `6B17F13A` → `2026-12-08T11:59:54Z` (vigente) | `200 image/jpeg` | **NO (descartada por `includeTypes`)** |
| 4 | `18186703627429321` | `VIDEO` | `reel` | `2026-12-03T02:17:19Z` | `/reel/DgeCSxyxASz/` | Sí | `6B16ED19` → `2026-12-07T17:30:01Z` (vigente) | `200 video/mp4` | Sí |
| 5 | `17957469876289008` | `IMAGE` | `image` | `2026-12-03T02:06:13Z` | `/p/DgeBG8DmA_4/` | Sí | `6B181DC7` → `2026-12-08T15:09:59Z` (vigente) | `200 image/jpeg` | **NO (descartada por `includeTypes`)** |
| 6 | `17958551037036133` | `CAROUSEL_ALBUM` (10) | `carousel` | `2026-12-01T16:28:37Z` | `/p/DgaaNphmCHN/` | Sí | `6B16B56C` → `2026-12-07T13:32:28Z` (vigente) | `200 image/jpeg` | Sí |

---

## 2. Revisión de caché del servidor y manejo de errores (Paso 4.2)

- En `src/lib/instagram-feed.functions.ts` (líneas 305–307) y `supabase/functions/instagram-feed/index.ts` (líneas 369–371):
  - Cuando la API de Meta falla después de haber tenido una respuesta previa, `if (cachedFeed) return ... stale: true` **no verificaba límite máximo de antigüedad**: podía servir datos obsoletos **indefinidamente** mientras la instancia siguiera viva.
  - Tampoco existía diferenciación de `tokenStatus` (`ok`, `expiring`, `invalid`, `rate_limited`), ni modo `health`, ni modo `media` (para refrescar una publicación al abrir el visor).
  - La misma falta de tope máximo para caché `stale` (60 min) y falta de modo `health` se detectó en `facebook-albums` y `youtube-feed`.

---

## 3. Filtro `includeTypes` y ordenamiento (Paso 4.3)

- En `src/config/social.config.ts` línea 10:
  `includeTypes: ["reel", "carousel"]` dejaba fuera las fotos simples (`IMAGE`).
- **Evidencia real:** de las 6 publicaciones actuales en el feed de `@academiagedeones`, **2 son fotos simples (`IMAGE`)** (`DggaNK0xKHS` del 4 dic y `DgeBG8DmA_4` del 3 dic), lo que hacía que el sitio mostrara solo 4 publicaciones y que **cualquier foto simple nueva subida por el club jamás apareciera** en `/galeria` ni en la Home.
- El ordenamiento por `timestamp` descendente en `normalizeMetaFeed` y `normalizeBeholdFeed` sí está presente y correcto.

---

## 4. Refresco del cliente y capas intermedias (Paso 4.4)

- `useInstagramFeed` ya opera con `AUTO_REFRESH_MS = 5 min`, `staleTime = 4 min`, `refetchIntervalInBackground: false`, `refetchOnWindowFocus: true`, `refetchOnReconnect: true`, `placeholderData: keepPreviousData`, `fetch(feedUrl, { cache: "no-store" })` y clave compartida entre Home y `/galeria`.
- No existe Service Worker ni caché PWA (`vite.config.ts`), y `src/server.ts` aplica `Cache-Control: no-cache, no-store, must-revalidate` en `/_serverFn/*`.
- **Brecha encontrada:** al abrir el visor de un reel o carrusel, el cliente no solicitaba una consulta fresca (`mode=media`) ni reintentaba una vez ante fallo del video.

---

## 5. Por qué no carga el reel «Feliz Cumpleaños ✨️ Gedeones» (Paso 4.5)

### Prueba empírica de `Referer` y CDN sobre el reel con video (`DgeCSxyxASz`)
| Variante | Estado HTTP | `Content-Type` | `Cross-Origin-Resource-Policy` | `Access-Control-Allow-Origin` |
|---|---|---|---|---|
| Sin `Referer` (`no-referrer`) | `200` | `video/mp4` | `cross-origin` | `*` |
| `Referer: https://gedeones-clubhouse-live.lovable.app/` | `200` | `video/mp4` | `cross-origin` | `*` |
| `Referer: https://www.instagram.com/` | `200` | `video/mp4` | `cross-origin` | `*` |

- **No es bloqueo por `Referer` ni vencimiento de `oe`:** todos los enlaces con `oe` están vigentes (vencen entre el 7 y el 11 de dic 2026) y responden `200`.
- **Causa raíz demostrada:** en la publicación `18419480203088709` (`https://www.instagram.com/reel/DgktZsJx8rI/`), el campo **`mediaUrl` viene explícitamente como `null`**. Según la documentación oficial de Meta (*IG Media*), Meta omite `media_url` en cualquier Reel que utilice audio con licencia o música de la biblioteca de Instagram.
- `ReelPlayer` (`src/components/site/InstagramPortal.tsx`, líneas 323–342) entraba de inmediato en `if (failed || !post.videoUrl)` y mostraba el mensaje incorrecto: *«NO SE PUDO CARGAR EL VIDEO — El enlace temporal de Instagram caducó…»*, sin intentar el reproductor incrustado oficial de Instagram (`https://www.instagram.com/reel/DgktZsJx8rI/embed/`, que verificado en vivo responde `HTTP 200`, `X-Frame-Options: null`, sin bloqueo `frame-ancestors`) ni ofrecer un botón directo a la publicación.
- Adicionalmente, `<video>` no incluía `referrerPolicy="no-referrer"` ni `crossOrigin` controlado.

---

## 6. Tabla comparativa inicial (antes de las correcciones — Paso 4.6)

> **Nota sobre Instagram real (`@academiagedeones`):** Instagram bloquea la lectura sin sesión iniciada y Google Chrome en este equipo no tiene habilitada la depuración remota (`DevToolsActivePort` ENOENT). Se respetó la regla de no iniciar sesión ni pedir credenciales; la columna «Instagram real» refleja lo verificable y queda abierta a confirmación visual con una captura del perfil si existen publicaciones posteriores al `2026-12-05 16:29 UTC`.

| # | Instagram real (`@academiagedeones`) | API / Feed Behold (en vivo) | Sitio antes de la corrección | Diferencia detectada |
|---|---|---|---|---|
| 1 | Pendiente captura del perfil *(si hay posts posteriores al 5 dic 16:29 UTC, Behold aún no los ha sincronizado)* | Reel `DgktZsJx8rI` · `2026-12-05` · «Feliz Cumpleaños ✨️ Gedeones» · `mediaUrl: null` | Destacada «Última publicación», **falla al abrir con error falso de enlace caducado** | **Sin video (`mediaUrl: null` por música con licencia) y sin fallback a embed oficial** |
| 2 | — | Carrusel `DgiVQccmBjd` (9 slides) · `2026-12-04` · «⚽🔥 ¡TU TALENTO…» | Visible en cuadrícula | Coincide |
| 3 | — | Foto `DggaNK0xKHS` (`IMAGE`) · `2026-12-04` · *(sin texto)* | **No aparecía** | **Descartada por `includeTypes: ["reel", "carousel"]`** |
| 4 | — | Reel `DgeCSxyxASz` · `2026-12-03` · «¡MEJORAMOS EN LA CANCHA…» · `200 video/mp4` | Visible y reproduce | Coincide |
| 5 | — | Foto `DgeBG8DmA_4` (`IMAGE`) · `2026-12-03` · «💙⚽ ¡ALEGRÍA = GEDEONES!…» | **No aparecía** | **Descartada por `includeTypes: ["reel", "carousel"]`** |
| 6 | — | Carrusel `DgaaNphmCHN` (10 slides) · `2026-12-01` · «⚽🔥 ¡DALE, AVANZA…» | Visible en cuadrícula | Coincide |

---

## 7. Conclusión de causas raíz (antes de Fase 2)

1. **Problema 1 («No se actualiza / faltan publicaciones nuevas»):**
   - **Causa raíz 1A:** `SOCIAL_CONFIG.includeTypes` excluía `"image"`, descartando 2 de las 6 publicaciones reales actuales (y cualquier foto nueva que suba el club).
   - **Causa raíz 1B:** las funciones de servidor (`instagram-feed`, `facebook-albums`, `youtube-feed`) servían caché `stale: true` sin límite máximo de tiempo ante fallos reiterados, y no exponían modo `health` para diagnosticar estado del token ni frescura real.
   - **Causa raíz 1C (limitación del proveedor actual):** `provider: "behold"` en plan gratuito devuelve solo las últimas 6 publicaciones según el ciclo propio de Behold.
2. **Problema 2 («El reel no carga — enlace temporal caducó»):**
   - **Causa raíz 2:** Meta omite `mediaUrl` (`null`) en el reel `DgktZsJx8rI` debido a música con derechos de autor. `ReelPlayer` no tenía cadena de recuperación (consulta fresca `mode=media` → reintento → reproductor incrustado oficial `/reel/<shortcode>/embed/` → último recurso con botones directos) y mostraba un mensaje engañoso de enlace caducado.


---

## Fase 2 · Resumen de correcciones aplicadas

1. **Actualización y visibilidad completa (`src/config/social.config.ts`, `src/lib/instagram-feed-parser.ts`, `src/lib/instagram-feed.functions.ts`, `supabase/functions/instagram-feed/index.ts`):**
   - Se incorporó `"image"` a `SOCIAL_CONFIG.includeTypes` (`["reel", "carousel", "image"]`) porque 2 de las 6 publicaciones reales más recientes en `@academiagedeones` eran fotos simples y estaban siendo descartadas silenciosamente.
   - Se acotó la ventana máxima de caché `stale` a **60 minutos** (`MAX_STALE_CACHE_MS = 3_600_000`) desde el último éxito (`lastSuccessAtMs`), evitando servir datos congelados indefinidamente.
   - Se diferenció `tokenStatus` (`ok`, `expiring`, `invalid`, `rate_limited`, `unconfigured`) y se evita enmascarar errores de autenticación (`tokenError: true`) con caché `stale`.
   - Se agregó `shortcode` validado con regex estricta (`^https:\/\/www\.instagram\.com\/(reel|p|tv)\/([A-Za-z0-9_-]+)\/?$`) y el constructor `buildInstagramEmbedUrl`.
   - Se agregó el modo `media` (`getInstagramFreshMedia` / `?mode=media&id=<id>`) con validación numérica estricta del `id`, verificación de pertenencia al perfil cacheado y caché máxima de **2 minutos**.
   - Se agregó el modo `health` (`getInstagramFeedHealth` / `?mode=health`) con metadatos públicos y cero exposición de secretos.
   - Se mantuvo `Cache-Control: no-cache, no-store, must-revalidate` en la Edge Function y `cache: "no-store"` en el cliente.

2. **Reproducción de reels y carruseles (`src/components/site/InstagramPortal.tsx`):**
   - Sin modificar la maquetación, tarjetas, mosaico, hero, filtros, animaciones ni marco del modal.
   - En `ReelPlayer`:
     1. Al abrir el visor pide enlaces frescos vía `getInstagramFreshMedia` y renderiza `<video>` con `referrerPolicy="no-referrer"`.
     2. Ante `onError`, reintenta **una sola vez** con `force: true`.
     3. Si no hay `videoUrl` (como el reel `DgktZsJx8rI` con música con derechos) o falla el segundo intento, muestra el **embed oficial de Instagram** (`https://www.instagram.com/reel/<shortcode>/embed/`) dentro del mismo contenedor.
     4. Último recurso (si también falla el embed o el permalink no admite embed): portada + `"No pudimos reproducir este video aquí."` + botones `"Ver en Instagram"` y `"Síguenos en Instagram"`. Se eliminó completamente el texto engañoso `"El enlace temporal de Instagram caducó…"`.
   - En `CarouselPlayer`: consulta enlaces frescos al abrir, reintenta una vez ante error de slide y usa el mismo fallback limpio.
   - En `InstagramPostCard`: se ocultó el pill vacío superior derecho cuando `post.kind === "image"`.

3. **Verificación secundaria (`facebook-albums` y `youtube-feed`):**
   - Se agregó límite máximo de caché `stale` de **60 minutos** (y bloqueo de `stale` ante `tokenError` en Facebook) y modo público `health` (`getFacebookAlbumsHealth` / `getYouTubeFeedHealth` y `?mode=health` en sus Edge Functions).

---

## Fase 3 · Verificación y resultados (2026-12-06 19:36 UTC)

### 3.1 Tabla comparativa final (Instagram real / API Behold / Sitio corregido)

> **Nota sobre perfil real:** Instagram bloqueó el acceso sin sesión al perfil web `@academiagedeones`, y el depurador remoto de Chrome no estaba activo en esta máquina (`DevToolsActivePort ENOENT`). La comparación verifica al 100% la fuente activa (`feeds.behold.so`) contra el servidor compilado del sitio; si el club subió publicaciones posteriores a `2026-12-05T16:29:18Z` que Behold (plan gratuito, máx. 6 ítems) no haya sincronizado aún, se solicita captura del perfil al usuario.

| # | ID | Tipo real | Fecha (UTC) | Permalink | En API Behold | En sitio tras corrección | Reproducción en visor |
|---|---|---|---|---|---|---|---|
| 1 | `18419480203088709` | `VIDEO` (Reel) | `2026-12-05T16:29:18Z` | `/reel/DgktZsJx8rI/` | Sí (`mediaUrl: null`) | **Sí (#1 Hero)** | **Embed oficial** `/reel/DgktZsJx8rI/embed/` (HTTP 200) |
| 2 | `17914797750667048` | `CAROUSEL_ALBUM` | `2026-12-04T18:19:14Z` | `/p/DgiVQccmBjd/` | Sí (9 slides) | **Sí (#2)** | Carrusel interactivo + refresco al abrir |
| 3 | `18052308038819602` | `IMAGE` | `2026-12-04T00:24:02Z` | `/p/DggaNK0xKHS/` | Sí | **Sí (#3 · antes omitida)** | Imagen completa en visor |
| 4 | `18186703627429321` | `VIDEO` (Reel) | `2026-12-03T02:17:19Z` | `/reel/DgeCSxyxASz/` | Sí (MP4 válido) | **Sí (#4)** | Video directo `<video>` MP4 + enlace fresco |
| 5 | `17957469876289008` | `IMAGE` | `2026-12-03T02:06:13Z` | `/p/DgeBG8DmA_4/` | Sí | **Sí (#5 · antes omitida)** | Imagen completa en visor |
| 6 | `17958551037036133` | `CAROUSEL_ALBUM` | `2026-12-01T16:28:37Z` | `/p/DgaaNphmCHN/` | Sí (10 slides) | **Sí (#6)** | Carrusel interactivo + refresco al abrir |

### 3.2 Pruebas ejecutadas

- **TypeScript (`tsc --noEmit`):** 0 errores (`TSC_OK`).
- **ESLint en 9 archivos modificados:** 0 errores ni advertencias (`ESLINT_ALL_CLEAN`).
- **Suite Vitest (`npm run test`):** **10/10 archivos · 63/63 pruebas en verde**, incluyendo:
  - `src/test/instagram-feed.test.ts` (8 pruebas): normalización de reels/carruseles/imágenes, `mediaUrl: null`, regex estricta de `shortcode` y `buildInstagramEmbedUrl`, validación numérica de IDs, decodificación de `oe`, límite de caché `stale` de 60 min y estados de token (`ok`, `expiring`, `invalid`, `rate_limited`, `unconfigured`).
  - `src/test/instagram-viewer.test.tsx` (6 pruebas de fallos controlados): carga con enlace fresco, reintento único con `force: true` tras error de video, caída automática a embed oficial en reels sin `media_url` (`DgktZsJx8rI`), caída a embed tras doble fallo de video, último recurso con `"No pudimos reproducir este video aquí."` + botones `"Ver en Instagram"` y `"Síguenos en Instagram"`, y recuperación/fallback en carruseles.
  - `src/test/auto-refresh.test.tsx` (3 pruebas): actualización automática compartida con llegada de publicación nueva sin perder datos ante fallo.
- **Compilación de producción (`npm run build`):** completada sin errores.
- **Verificación funcional en vivo sobre `.output/server/index.mjs`:**
  - Rutas SSR `/`, `/galeria`, `/futbol`, `/live`: todas HTTP `200`.
  - `getInstagramFeed`: HTTP `200`, `configured: true`, `stale: false`, `tokenStatus: "ok"`, 6 publicaciones (2 reels, 2 carruseles, 2 fotos).
  - `getInstagramFreshMedia("18419480203088709")`: HTTP `200`, `found: true`, `shortcode: "DgktZsJx8rI"`, `hasVideoUrl: false`, `hasThumb: true`.
  - `getInstagramFreshMedia("18186703627429321")`: HTTP `200`, `found: true`, `shortcode: "DgeCSxyxASz"`, `hasVideoUrl: true`.
  - `getInstagramFreshMedia("99999999999999999")` y `getInstagramFreshMedia("abc/../me")`: rechazados con `{ found: false }`.
  - `getInstagramFeedHealth`: HTTP `200`, `provider: "behold"`, `tokenStatus: "ok"`, `postsCount: 6`, `newestPermalink: "https://www.instagram.com/reel/DgktZsJx8rI/"`, `newestHasMedia: false`.
  - `getYouTubeFeed` + `getYouTubeFeedHealth`: HTTP `200`, `source: "rss"`, `videosCount: 9`, más reciente `7wbw3bVNtJU` (`2026-11-29T16:15:32+00:00`).
  - `getFacebookAlbumsHealth`: HTTP `200`, `provider: "sociablekit"`, `configured: true`, `tokenStatus: "ok"`.


---

### 3.3 Contraste definitivo con captura real de `@academiagedeones` (2026-12-06 16:57 CLST)

El usuario aportó una captura directa de los primeros 10 cuadros del perfil real `@academiagedeones`. Al contrastar esa captura contra una consulta en vivo a `https://feeds.behold.so/AzkOjxwgUaYjthhOYMy8` realizada en el mismo minuto (`HTTP 200`, `cache-control: public, max-age=10, s-maxage=10`, 6 ítems):

| Posición real en IG | Publicación real en `@academiagedeones` | Tipo | ¿Está en Behold hoy? | ¿Qué pasaba en el sitio? |
|---|---|---|---|---|
| **#1 (más nueva)** | Carrusel: jugadora con camiseta azul/roja conduciendo balón en cancha | Carrusel | **NO** (Behold aún no la sincronizó) | No podía mostrarse porque Behold no la devuelve |
| #2 | Reel: *"Feliz Cumpleaños Fernando, Máxi, Sebas"* (`DgktZsJx8rI`) | Reel | Sí (como #1 en Behold, `mediaUrl: null`) | Quedaba fija como "Última publicación" y no reproducía (ya corregido con embed oficial) |
| #3 | Carrusel: jugador camiseta naranja (`DgiVQccmBjd`) | Carrusel | Sí (como #2) | Visible |
| #4 | Foto: *"¡MATRICÚLATE HOY Y CRECE CON GEDEONES! 2027 !!"* (`DggaNK0xKHS`) | Foto simple | Sí (como #3) | Antes oculta por `includeTypes`; **ya visible** |
| #5 | Reel: charla grupal dorsal 34 (`DgeCSxyxASz`) | Reel | Sí (como #4) | Visible |
| #6 | Foto: *"¡ALEGRÍA = GEDEONES!"* (`DgeBG8DmA_4`) | Foto simple | Sí (como #5) | Antes oculta por `includeTypes`; **ya visible** |
| #7 | Carrusel: entrenamiento vallas y aros (`DgaaNphmCHN`) | Carrusel | Sí (como #6) | Visible |
| #8 | Reel: balón en movimiento | Reel | **NO** (tope de 6 del plan gratuito de Behold) | Fuera de rango de Behold |
| #9 | Reel: camiseta roja en movimiento | Reel | **NO** (tope de 6 del plan gratuito de Behold) | Fuera de rango de Behold |
| #10 | Reel: charla grupal con petos | Reel | **NO** (tope de 6 del plan gratuito de Behold) | Fuera de rango de Behold |

**Conclusión definitiva sobre por qué no se actualizaba la "Última publicación":**
- El cuello de botella está en **Behold** (`SOCIAL_CONFIG.provider = "behold"`): el feed JSON público de Behold todavía no refleja la publicación #1 (el carrusel de la jugadora con camiseta azul/roja) y además recorta el feed a 6 ítems (#2 a #7).
- Soluciones:
  1. **Corto plazo (con Behold):** forzar sincronización / reconectar la cuenta de Instagram en el panel de Behold (`AzkOjxwgUaYjthhOYMy8`).
  2. **Definitiva (actualización real cada 5 minutos y hasta 25 publicaciones):** cargar `INSTAGRAM_ACCESS_TOKEN` en los secretos del backend en Lovable y cambiar `SOCIAL_CONFIG.provider` a `"meta"`.


### 3.4 Cambio a proveedor oficial `"meta"` con respaldo sin corte

- Se actualizó `SOCIAL_CONFIG.provider` a `"meta"` en `src/config/social.config.ts`.
- En `src/lib/instagram-feed.functions.ts`, el orden de resolución quedó:
  1. `INSTAGRAM_ACCESS_TOKEN` (en Secrets o tabla `instagram_token`) → consulta directa a Meta Graph API (`graph.instagram.com/v21.0/me/media`, hasta 25 publicaciones, refresco cada 5 min).
  2. Edge Function `instagram-feed` si el secreto fue cargado en Supabase Edge Secrets.
  3. Respaldo temporal con `beholdFeedUrl` mientras no se cargue el secreto en Lovable, reportando `tokenStatus: "unconfigured"` en `getInstagramFeedHealth` hasta que entre el token oficial de Meta.
