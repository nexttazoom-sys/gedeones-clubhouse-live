# Guía de despliegue en hosting propio (cPanel / Hostinger / DonWeb · PHP + HTML)

Esta rama (`hosting-independiente`) convierte el sitio del **Club Deportivo Gedeones** en una web **100% autónoma** sin ninguna dependencia de **Lovable**, **Supabase** ni **Node.js en el servidor**. Todo corre directo en tu carpeta `public_html/` con PHP tradicional.

---

## Qué incluye la carpeta compilada (`dist/`)

Al ejecutar `npm run build`, se genera la carpeta `dist/` lista para subir a `public_html/`:

- `index.html` + `assets/` — aplicación completa (React + Vite + Tailwind) con el mismo diseño visual.
- `images/` — todas las fotos del club (`deporte-01.jpg` a `deporte-20.jpg`) y el escudo (`gedeones-logo.png`) en local, sin enlaces externos de Lovable.
- `.htaccess` — enrutamiento SPA para que funcionen todas las URLs (`/futbol`, `/galeria`, `/live`, `/tienda`, `/inscripcion`, etc.) al recargar la página, y cabeceras de caché correctas.
- `api/enviar-formulario.php` — receptor PHP sin dependencias que valida y envía los correos de inscripción y patrocinadores a `academiagedeonescl@gmail.com`.
- `api/youtube-feed.php` — consulta en vivo el canal oficial de YouTube (`@academiagedeones`) desde tu servidor PHP con caché de 240 s (refresco automático cada 5 min en la web).

---

## Opción 1 · Subida manual directa desde Git (cPanel / File Manager / FTP)

1. Descarga esta rama desde GitHub:
   ```bash
   git clone -b hosting-independiente https://github.com/nexttazoom-sys/gedeones-clubhouse-live.git
   cd gedeones-clubhouse-live
   npm install
   npm run build
   ```
2. Abre el **Administrador de archivos (File Manager)** de tu hosting (o FileZilla por FTP/SFTP) y entra a **`public_html/`**.
3. Sube **todo el contenido interno de la carpeta `dist/`** (incluyendo el archivo oculto `.htaccess`, la carpeta `assets/`, `images/` y `api/`) dentro de `public_html/`.
4. **Configura el correo de formularios (una sola vez):**
   - Edita `public_html/api/enviar-formulario.php` en el File Manager:
     - Cambia `$FROM_EMAIL` por un correo real de tu dominio (ej. `notificaciones@academiagedeones.cl`).
     - Revisa `$ALLOWED_ORIGINS` para incluir tu dominio real (`https://academiagedeones.cl`, `https://www.academiagedeones.cl`).
     - *(Recomendado si `mail()` cae en spam)*: completa `$SMTP_HOST`, `$SMTP_PORT`, `$SMTP_ENCRYPTION`, `$SMTP_USER` y `$SMTP_PASS` con los datos SMTP de tu cPanel/Hostinger o con Gmail (usando Contraseña de aplicación).
5. **Comprueba que todo quedó vivo:**
   - `https://tudominio.cl/` (Home + Momentos de la semana + Gedeones LIVE).
   - `https://tudominio.cl/api/enviar-formulario.php?ping=1` → debe devolver `{"ok":true,"service":"gedeones-forms-php",...}`.
   - `https://tudominio.cl/api/youtube-feed.php?mode=health` → debe devolver `{"configured":true,"source":"rss-php",...}`.

---

## Opción 2 · Despliegue automático con GitHub Actions (recomendada)

Con esto, cada modificación que hagamos aquí y subamos a la rama `hosting-independiente` se compila y publica **sola** en tu hosting (sin que tengas que subir archivos ni compartir contraseñas en el chat):

1. En tu repositorio de GitHub entra a **Settings → Secrets and variables → Actions → New repository secret** y agrega los datos FTP/FTPS de tu hosting:
   - `FTP_SERVER` → servidor FTP (ej. `ftp.academiagedeones.cl` o la IP que da tu hosting).
   - `FTP_USERNAME` → usuario FTP de cPanel/Hostinger/DonWeb.
   - `FTP_PASSWORD` → contraseña FTP.
   - `FTP_REMOTE_DIR` *(opcional)* → carpeta destino (por defecto `./public_html/`).
2. *(Opcional)* En **Variables** (misma pantalla, pestaña *Variables*), crea `VITE_SITE_URL` con tu dominio final (ej. `https://www.academiagedeones.cl`).
3. El flujo `.github/workflows/deploy-hosting.yml` compila y sube `dist/` automáticamente, **respetando `api/enviar-formulario.php`** en tu servidor para nunca sobrescribir tus credenciales SMTP tras la primera subida.

---

## Dónde editar el contenido del club (sin Lovable ni Supabase)

- **Contactos, WhatsApp, redes, fotos, horarios, patrocinadores y catálogo de tienda:** [src/config/site.ts](../src/config/site.ts) y [src/lib/store.ts](../src/lib/store.ts).
- **Imágenes locales del club:** carpeta `public/images/` (referenciadas como `/images/archivo.jpg`).
- **Ritmo de actualización automática (5 minutos):** `AUTO_REFRESH_MINUTES` en [src/config/autoRefresh.config.ts](../src/config/autoRefresh.config.ts).
- **Feed de Instagram (Behold):** `SOCIAL_CONFIG.beholdFeedUrl` en [src/config/social.config.ts](../src/config/social.config.ts).
- **Álbumes de Facebook (SociableKIT):** `FACEBOOK_CONFIG.sociablekitEmbedUrl` en [src/config/facebook.config.ts](../src/config/facebook.config.ts).
