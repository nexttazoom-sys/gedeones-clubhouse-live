# Conexión de álbumes de Facebook en `/futbol`

La sección **Galería** de `/futbol` muestra automáticamente los **últimos 4 álbumes** subidos a la fanpage del Club Deportivo Gedeones (`100057615362219`) mediante la **Meta Graph API (v27.0)**. Mientras el token no esté cargado, el sitio muestra de forma segura el respaldo de 4 fotos estáticas sin errores.

---

## (a) Requisitos previos

- Quien genere el token debe tener rol de **Administrador** (control total o tareas de gestión) en la fanpage del club:  
  `https://www.facebook.com/profile.php?id=100057615362219`
- Cuenta verificada en [developers.facebook.com](https://developers.facebook.com).

---

## (b) Crear o reutilizar la app en Meta for Developers

1. Entra a [developers.facebook.com/apps](https://developers.facebook.com/apps).
2. Puedes **reutilizar la misma app** que ya usas para Instagram o crear una nueva app de tipo **Empresa (Business)**.
3. En **Explorador de la API Graph** (`Tools → Graph API Explorer`), selecciona esa app y agrega los permisos necesarios para leer los álbumes y fotos de tu propia página:
   - `pages_show_list` (para listar la fanpage y obtener su token de página vía `/me/accounts`).
   - `pages_read_engagement` (requerido por Meta para leer álbumes, portadas y fotos de una página publicada).
   - *(Solo si Meta lo pide en cuentas con restricciones de contenido)* `pages_read_user_content`.

---

## (c) Obtener el Token de Acceso de Página de larga duración (y cuánto dura)

Un token común vence en ~1–2 horas. Para obtener un **Page Access Token sin vencimiento fijo** (*Expires: never*):

1. En el **Graph API Explorer**, genera un **User Access Token** temporal aceptando los permisos sobre la fanpage del club.
2. Intercambia ese token de usuario por uno de **larga duración (60 días)** llamando desde tu terminal o el servidor (nunca pegues tu `APP_SECRET` en el navegador):
   ```
   GET https://graph.facebook.com/v27.0/oauth/access_token
     ?grant_type=fb_exchange_token
     &client_id=<TU_APP_ID>
     &client_secret=<TU_APP_SECRET>
     &fb_exchange_token=<TOKEN_USUARIO_CORTO>
   ```
3. Con el `access_token` de 60 días obtenido, consulta tus páginas:
   ```
   GET https://graph.facebook.com/v27.0/me/accounts?access_token=<TOKEN_USUARIO_60_DIAS>
   ```
4. En la respuesta busca el objeto con `"id": "100057615362219"` y copia su campo `"access_token"`. Ese es el **`FACEBOOK_PAGE_ACCESS_TOKEN`**.
5. Puedes verificarlo en el [Depurador de tokens de Meta](https://developers.facebook.com/tools/debug/accesstoken/): debe decir **Tipo: Página** y **Vence: Nunca**.

> **¿Cuánto dura realmente?** Aunque no tiene fecha fija de vencimiento, Meta lo revoca automáticamente si: el administrador cambia su contraseña de Facebook, cierra sesión en todos los dispositivos, pierde su rol en la fanpage, revoca la app, o vence la ventana de 90 días de acceso a datos del usuario.

---

## (d) Cargar los secretos y desplegar la función

1. En el panel de **Secrets** de tu backend (Lovable Cloud / Supabase), agrega **estos dos secretos exactos** (nunca los subas al repositorio ni los pegues en un chat):
   - `FACEBOOK_PAGE_ID` = `100057615362219`
   - `FACEBOOK_PAGE_ACCESS_TOKEN` = *(el token de página obtenido en el paso c)*
2. Despliega la Edge Function `supabase/functions/facebook-albums/index.ts` (o reinicia el entorno del servidor si los secretos se inyectan directamente en el servidor de la app).
3. *(Opcional)* Si publicas en un dominio personalizado distinto a `https://gedeones-clubhouse-live.lovable.app`, agrega ese origen en la variable `ALLOWED_ORIGINS` (separados por coma) para la cabecera CORS de la Edge Function.

---

## (e) Cómo comprobar que funciona

1. Entra a `/futbol` y baja a la sección **Galería**:
   - Debes ver **4 tarjetas de álbum** con su portada 4:3, título, cantidad de fotos y fecha en español de Chile.
   - Haz clic en un álbum: debe abrirse el visor dentro del sitio y cargar sus fotos; la URL cambiará a `/futbol?album=<ID>` (puedes copiar y compartir ese enlace).
2. **Prueba de actualización automática:** sube un álbum nuevo con al menos 1 foto en la fanpage de Facebook. Después de **15 minutos** (`refreshMinutes` en `src/config/facebook.config.ts`) o al recargar tras expirar la caché, el álbum nuevo aparecerá primero con la etiqueta **Nuevo** y el cuarto anterior saldrá de la lista sin tocar código.

---

## (f) Qué hacer si dejan de aparecer los álbumes

Cuando falla el token o Meta responde error, `/futbol` vuelve automáticamente al **modo respaldo** (las 4 fotos estáticas + botón *Ver álbumes en Facebook*) para que los visitantes nunca vean un error.

Si notas que volvió al respaldo:
1. Revisa los logs de la función `facebook-albums`: si aparece `code=190` o `code=102`, el token venció o fue revocado (suele pasar tras cambiar la contraseña de Facebook del admin o cambiar roles en la fanpage).
2. Repite el paso **(c)** para generar un nuevo `FACEBOOK_PAGE_ACCESS_TOKEN` y actualiza el secreto en el panel de Secrets.
3. Verifica también que los álbumes en Facebook sean **públicos** y que sean álbumes creados por la página (los álbumes automáticos de perfil, portada, biografía y subidas desde celular se excluyen intencionalmente).

---

## (g) Alternativa sin manejar tokens de Meta

Si en el futuro el club prefiere no administrar apps ni tokens en Meta for Developers, existen servicios de terceros especializados en incrustar feeds/álbumes de Facebook (por ejemplo EmbedSocial, Elfsight o Behold/SociableKIT), cada uno con sus propios planes gratuitos/pagos y límites de vistas. Esta opción **no está implementada** en el proyecto; aquí se usa exclusivamente la Graph API oficial de Meta.
