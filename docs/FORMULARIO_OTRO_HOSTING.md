# Usar los formularios a través de otro hosting

Los formularios de inscripción (`/inscripcion`, `/futbol`, `/basquet-femenino`, `/fit`) y patrocinadores (`/patrocinadores`) ahora pueden enviar solicitudes a **cualquier hosting externo** (cPanel, Hostinger, DonWeb, VPS, Formspree, Make, n8n, etc.) sin perder compatibilidad con Supabase ni Resend.

---

## Opción 1 — Directo desde el navegador a tu otro hosting (recomendada si quieres usar el correo de tu hosting PHP)

Sirve incluso si subes la web a un hosting estático o si quieres que los correos salgan desde tu servidor cPanel / Hostinger / DonWeb hacia `academiagedeonescl@gmail.com`.

1. Sube el archivo [`docs/hosting-externo/enviar-formulario.php`](./hosting-externo/enviar-formulario.php) a tu otro hosting (por ejemplo en `https://tudominio.cl/api/enviar-formulario.php`). No requiere Composer ni librerías externas.
2. Verifica que esté activo abriendo `https://tudominio.cl/api/enviar-formulario.php?ping=1` en tu navegador (debe devolver `{"ok":true,"service":"gedeones-forms-php",...}`).
3. Dentro de `enviar-formulario.php`, edita:
   - `$FROM_EMAIL`: un correo real de ese hosting (ej. `notificaciones@tudominio.cl`) para que Gmail no lo envíe a spam.
   - `$ALLOWED_ORIGINS`: el dominio donde corre la web del club (ej. `https://gedeones-clubhouse-live.lovable.app` y tu dominio final).
   - *(Opcional, recomendado si tu hosting bloquea `mail()` o cae en spam)*: completa `$SMTP_HOST`, `$SMTP_PORT`, `$SMTP_ENCRYPTION`, `$SMTP_USER` y `$SMTP_PASS` con los datos SMTP de tu cPanel o de Gmail (usando una Contraseña de aplicación).
4. Conecta la URL en el proyecto (elige **una** de las dos formas):
   - **En el código:** abre `src/config/site.ts` y pon la URL en `FORM_CONFIG.externalEndpointUrl`:
     ```ts
     export const FORM_CONFIG = {
       externalEndpointUrl: "https://tudominio.cl/api/enviar-formulario.php",
     } as const;
     ```
   - **Por variable de entorno (sin tocar código):** define `VITE_FORM_ENDPOINT_URL="https://tudominio.cl/api/enviar-formulario.php"` en el panel de tu hosting (Vercel, Netlify, Cloudflare, etc.).

Con esto, al presionar **Enviar**, el formulario valida los datos en el cliente y hace un `POST` JSON directo a tu hosting externo.

---

## Opción 2 — Guardar en Supabase Y además reenviar a tu otro hosting (servidor a servidor, sin CORS)

Si mantienes el servidor de la app activo y quieres **seguir guardando cada registro en `club_submissions` (Supabase)** mientras tu otro hosting envía el correo a `academiagedeonescl@gmail.com`:

1. Deja `FORM_CONFIG.externalEndpointUrl` vacío (`""`).
2. Sube `enviar-formulario.php` a tu otro hosting y opcionalmente define `$SHARED_TOKEN` (una clave secreta aleatoria).
3. En los **Secrets / variables de entorno** del servidor donde corre la web, agrega:
   - `SUBMISSIONS_WEBHOOK_URL` = `https://tudominio.cl/api/enviar-formulario.php`
   - `SUBMISSIONS_WEBHOOK_TOKEN` = *(el mismo valor que pusiste en `$SHARED_TOKEN`, opcional)*

---

## Formato JSON enviado al endpoint externo

Cada envío realiza un `POST` con `Content-Type: application/json`:

```json
{
  "kind": "enrollment",
  "to": "academiagedeonescl@gmail.com",
  "subject": "Nueva inscripción · Básquet Femenino — Camila Soto",
  "replyTo": "camila@example.cl",
  "payload": {
    "apoderado": "Camila Soto",
    "telefono": "+56 9 1234-5678",
    "email": "camila@example.cl",
    "disciplina": "Básquet Femenino",
    "hijo": "Antonia",
    "edad": "14",
    "planFamilia": "Sí"
  }
}
```

Cualquier respuesta HTTP `2xx` (por ejemplo `200 OK` con `{ "success": true }`) confirma el envío y muestra la pantalla **¡Inscripción recibida!** con el botón de confirmación por WhatsApp.
