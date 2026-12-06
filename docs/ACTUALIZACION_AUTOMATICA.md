# Actualización automática de redes sociales (cada 5 minutos)

El contenido conectado a las redes oficiales del Club Deportivo Gedeones se actualiza solo, **sin que el visitante tenga que recargar la página**, y sin cerrar ni reiniciar ningún video o visor que esté abierto.

---

## Qué se actualiza solo y cada cuánto

| Sección / Fuente | Páginas donde aparece | Ritmo de actualización | Caché del servidor |
|---|---|---|---|
| **Instagram** (reels y carruseles) | Home (`/`, *Momentos de la semana*) y `/galeria` | Cada **5 minutos** (una sola consulta compartida) | 4 minutos (240 s) |
| **Facebook** (últimos 4 álbumes y fotos) | `/futbol` (*Galería*, modo API de Meta) | Cada **5 minutos** | 4 minutos (240 s) |
| **YouTube** (Gedeones LIVE) | Home (`/`) y `/live` | Cada **5 minutos** (una sola consulta compartida) | 4 minutos (240 s) |
| **Galería propia del club** (*Fotos del club*) | `/galeria` (panel `/admin/galeria`) | Cada **60 segundos** + tiempo real (Realtime) | Sin cambios |

- Cuando el visitante cambia de pestaña o minimiza el navegador, **no se hacen consultas en segundo plano** (`refetchIntervalInBackground: false`). Al volver a la pestaña después de más de 4 minutos, se actualiza de inmediato.
- Si el visitante tiene abierto un reel, carrusel, álbum o partido de YouTube en el visor, **el refresco ocurre en segundo plano sin cerrar ni reiniciar lo que está viendo**.
- Si una actualización puntual falla (por ejemplo por corte de señal), la página **conserva el contenido anterior** sin mostrar errores y vuelve a intentar en el siguiente ciclo.

---

## ¿Por qué una publicación nueva puede tardar unos minutos en aparecer?

Cuando publicas un reel, un álbum o un partido nuevo:
1. Primero, **Instagram, Facebook o YouTube** (o el proveedor intermedio como Behold / SociableKIT) tarda entre 1 y varios minutos en publicar el contenido en su API o feed.
2. Luego, nuestra caché del servidor vence como máximo a los **4 minutos** (240 segundos) y el navegador vuelve a consultar cada **5 minutos**.

En total, una publicación nueva suele aparecer entre **1 y ~5 minutos** después de estar disponible en la red social, más el pequeño retraso propio de cada plataforma.

---

## Dónde cambiar el ritmo en el futuro

Todo el ritmo de redes sociales está centralizado en **un solo archivo**:

- `src/config/autoRefresh.config.ts` → cambia `AUTO_REFRESH_MINUTES = 5` al valor en minutos que necesites (y opcionalmente `AUTO_REFRESH_STALE_MS`).
- En el servidor, la caché por defecto es de **240 segundos** (4 minutos) y se puede ajustar sin tocar código con la variable de entorno opcional `CACHE_TTL_SECONDS`.

---

## Renovación semanal automática del token de Instagram (opcional, solo si usas proveedor `"meta"`)

La Edge Function `supabase/functions/instagram-feed/index.ts` incluye soporte para renovación programada semanal (`POST /functions/v1/instagram-feed?action=refresh-token` con cabecera `x-cron-secret`).

Para activarla en Lovable Cloud / Supabase (si usas el proveedor oficial `"meta"` en lugar de Behold):
1. Guarda un secreto aleatorio `CRON_SECRET` en **Secrets** del backend.
2. En el editor SQL de Lovable Cloud (con las extensiones `pg_cron` y `pg_net` habilitadas), ejecuta una sola vez:

```sql
SELECT cron.schedule(
  'refresh-instagram-token-weekly',
  '0 6 * * 1', -- Todos los lunes a las 06:00 UTC
  $$
  SELECT net.http_post(
    url := 'https://<TU_PROYECTO>.supabase.co/functions/v1/instagram-feed?action=refresh-token',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', '<TU_CRON_SECRET>'
    ),
    body := '{}'::jsonb
  );
  $$
);
```
