# Guía paso a paso: conectar Instagram (`@academiagedeones`) al sitio web

Esta guía explica cómo activar la conexión automática entre el Instagram del Club Deportivo Gedeones (`@academiagedeones`) y las secciones **Momentos de la semana** (en la Home) y **Galería** (`/galeria`), usando la vía oficial de Meta (**Instagram API con inicio de sesión de Instagram**).

> **Importante:** Mientras no se cargue un token, el sitio funciona normalmente en **modo respaldo** (muestra las fotos del club en la Home y el bloque de invitación en `/galeria`, sin errores).

---

## Paso 1 · Convertir `@academiagedeones` en cuenta Profesional (gratis)

La API oficial de Meta exige que la cuenta sea **Profesional** (*Empresa / Business* o *Creador / Creator*). No funciona con cuentas personales.

1. Abre la app de **Instagram** en el celular con la cuenta `@academiagedeones`.
2. Entra a tu perfil → toca el menú **☰** (arriba a la derecha) → **Configuración y privacidad**.
3. Baja hasta **Tipo de cuenta y herramientas** → **Cambiar a cuenta profesional**.
4. Elige **Empresa** (recomendado para el club) o **Creador**, selecciona la categoría (ej. *Club deportivo* o *Equipo deportivo*) y confirma.
5. Asegúrate de que la cuenta quede **Pública**.

---

## Paso 2 · Crear la app en Meta Developers y generar el token

1. Entra a [developers.facebook.com](https://developers.facebook.com/) e inicia sesión con una cuenta administradora de Meta.
2. Haz clic en **Mis apps** → **Crear app**.
   - Caso de uso: elige **Otro** (o **Administrar mensajes y contenido en Instagram**).
   - Tipo de app: **Empresa (Business)** y ponle un nombre claro, por ejemplo `Gedeones Web`.
3. En el panel izquierdo de tu nueva app, agrega el producto **Instagram** → **Configuración de la API con inicio de sesión de Instagram** (*Instagram API with Instagram Login*).
4. En **Roles de la app → Roles**, agrega a `@academiagedeones` como **Instagram Tester** (y acepta la invitación desde Instagram en *Configuración → Permisos del sitio web → Invitaciones de evaluadores*).
5. Vuelve al panel **Configuración de la API con inicio de sesión de Instagram → Generar tokens de acceso**:
   - Haz clic en **Agregar cuenta** y autoriza `@academiagedeones` con el permiso **`instagram_business_basic`**.
   - Haz clic en **Generar token** y cópialo en un lugar seguro (no lo pegues en archivos del código ni lo envíes por chat público).

---

## Paso 3 · Obtener el token de larga duración (60 días)

El token que entrega el panel de **Generar tokens de acceso** de *Instagram API with Instagram Login* suele ser ya de larga duración (60 días). Si obtuviste un token de corta duración (1 hora) vía OAuth, puedes canjearlo por uno de **60 días** desde tu servidor o terminal con el **Secreto de la app de Instagram** (*Instagram App Secret*):

```bash
curl -G "https://graph.instagram.com/access_token" \
  --data-urlencode "grant_type=ig_exchange_token" \
  --data-urlencode "client_secret=TU_INSTAGRAM_APP_SECRET" \
  --data-urlencode "access_token=TU_TOKEN_CORTO"
```

La respuesta incluirá `"access_token"` y `"expires_in": 5184000` (60 días).

---

## Paso 4 · Cargar el secreto en Lovable Cloud / Supabase

Nunca pongas el token en `.env` ni dentro del código fuente. Guárdalo solo en **Secrets**:

1. Abre el proyecto en **Lovable** → **Settings → Secrets** (o en el panel de **Supabase → Edge Functions → Secrets**).
2. Crea el secreto:
   - **Nombre:** `INSTAGRAM_ACCESS_TOKEN`
   - **Valor:** el token de larga duración obtenido en el Paso 3.
3. *(Recomendado para persistir la renovación automática del token)* Pide en el editor de **Lovable** crear la tabla privada `instagram_token` con RLS activado y **sin políticas públicas** (solo accesible desde el servidor con `SUPABASE_SERVICE_ROLE_KEY`):
   - `id`: `bigint` (primary key, identity)
   - `access_token`: `text not null`
   - `refreshed_at`: `timestamptz not null default now()`
4. Si usas la Edge Function de Supabase, despliega `supabase/functions/instagram-feed/index.ts`. En Lovable (TanStack Start), la función de servidor `src/lib/instagram-feed.functions.ts` se despliega automáticamente junto con el sitio al publicar.

---

## Paso 5 · Comprobar que funciona

1. Publica o recarga el sitio (`/` y `/galeria`).
2. En **Momentos de la semana** (Home) verás aparecer los últimos reels y carruseles de `@academiagedeones` en el mosaico (1 destacado grande + hasta 8 tarjetas) y el contador de seguidores en el chip del perfil.
3. En `/galeria` verás la última publicación en grande arriba, seguida de la grilla **Más publicaciones** y, debajo, **Fotos del club**.
4. Haz clic en un reel para confirmar que se reproduce dentro del sitio y en un carrusel para confirmar que se deslizan las diapositivas.
5. **Cómo probar la actualización automática:** sube un nuevo reel o carrusel a `@academiagedeones`, espera hasta 30 minutos (`SOCIAL_CONFIG.refreshMinutes`) o recarga el sitio cuando venza la caché y verás la nueva publicación automáticamente como destacada.

---

## Paso 6 · Renovación automática y qué hacer si el token vence

- **Renovación automática:** cada vez que el servidor detecta que pasaron más de **30 días** desde la última renovación (`refreshed_at`), llama automáticamente a:
  `GET https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=...`
  y guarda el token renovado (otros 60 días nuevos). Mientras el sitio reciba al menos una visita cada 60 días (y exista la tabla privada `instagram_token`), el token se renueva solo.
- **Si dejan de aparecer publicaciones** (porque el token venció sin visitas, se cambió la contraseña de Instagram o se revocó el permiso):
  1. El sitio no se rompe: vuelve automáticamente al modo respaldo.
  2. Genera un token nuevo siguiendo el **Paso 2 y Paso 3**.
  3. Actualiza el secreto `INSTAGRAM_ACCESS_TOKEN` en Lovable (y, si usas la tabla `instagram_token`, borra la fila vencida para que vuelva a sembrarse con el nuevo secreto).

---

## Paso 7 · Alternativa sin backend: proveedor `"behold"` (opcional)

Si prefieren no configurar Meta Developers ni secretos en el backend, el sitio trae soporte opcional para **Behold** (un servicio externo de terceros con planes gratuitos/pagos y límites propios):

1. Crea una cuenta en [behold.so](https://behold.so/), conecta `@academiagedeones` y crea un **JSON Feed**.
2. Copia la URL pública del feed JSON que entrega Behold.
3. En `src/config/social.config.ts`, cambia:
   ```ts
   provider: "behold",
   beholdFeedUrl: "https://feeds.behold.so/TU_FEED_ID",
   ```
4. Guarda y publica. El portal leerá directamente ese feed y adaptará reels y carruseles al mismo diseño y visor modal.

> **Recomendación:** mantener el proveedor oficial `"meta"` como principal para no depender de cuotas ni planes de terceros.
