# Guía del panel de Galería (`/admin/galeria`)

Esta guía explica en lenguaje simple cómo subir, organizar, ocultar o eliminar fotos de la sección **«Fotos del club»** en `/galeria` sin tocar código.

---

## 1. Cómo entrar al panel

1. Abre `/admin/login` en tu navegador (no hay enlaces públicos hacia esta página en el menú).
2. Inicia sesión con tu correo y contraseña de administrador del Club Deportivo Gedeones (la misma cuenta que usas para la tienda).
3. En la barra superior del panel, haz clic en **Galería** (o entra directo a `/admin/galeria`).

---

## 2. Cómo subir fotos y asignarles categoría

1. En el bloque **Subir fotos nuevas**, elige primero la **Categoría inicial**:
   - **Fútbol**
   - **Básquet Femenino**
   - **Gedeones Fit**
   - **Arqueros**
   - **Sábado familiar**
   - **General (solo en Todas)**: fotos institucionales o eventos mixtos que se verán únicamente en el filtro *Todas*.
2. *(Opcional)* Escribe una **Etiqueta visible** corta (por ejemplo `Fútbol Sub 12 · Torneo`). Si la dejas vacía, usará el nombre de la categoría.
3. Arrastra una o varias fotos al recuadro o presiona **Seleccionar fotos**:
   - Formatos aceptados: **JPG, PNG o WebP**, hasta **8 MB** por foto.
   - El navegador las optimiza automáticamente (máximo 2000 px por lado y formato WebP) y muestra una barra de progreso por archivo.
4. Al terminar, verás una confirmación y las fotos aparecerán **solas en `/galeria`**:
   - De inmediato al recargar `/galeria`.
   - En menos de 60 segundos (o al instante si Realtime está activo) en una pestaña que ya estuviera abierta.

> **Protección de menores:** evita escribir nombres propios de niños o niñas en la etiqueta o en el texto alternativo.

---

## 3. Cómo editar, reordenar, ocultar o eliminar

- **Editar etiqueta, categoría o texto alternativo:** modifica los campos junto a la miniatura y presiona **Guardar**.
- **Cambiar categoría a varias fotos a la vez:** marca las casillas de la izquierda (o *Seleccionar todas*), elige la categoría en la barra superior y presiona **Aplicar categoría a seleccionadas**.
- **Reordenar:** usa los botones **Subir (↑)** y **Bajar (↓)** de cada foto.
- **Ocultar temporalmente:** haz clic en el ícono de **ojo** (pasa a estado *Oculta* y deja de verse en `/galeria` sin perder el archivo).
- **Eliminar definitivamente:** haz clic en el ícono de **basurero** y confirma. Esto borra tanto el registro en la galería como el archivo en el almacenamiento.

---

## 4. Qué hacer si una foto no aparece en `/galeria`

1. Verifica en `/admin/galeria` que la foto tenga la etiqueta naranja **Publicada** (y no *Oculta*).
2. Revisa la categoría asignada: si está en **General**, solo aparece en el filtro **Todas**.
3. Espera hasta 60 segundos o recarga `/galeria` con `Ctrl + F5`.
4. Si en `/admin/galeria` aparece un aviso diciendo que falta la tabla `gallery_photos`, aplica el SQL de la sección 5 en Lovable Cloud.

---

## 5. Configuración inicial de base de datos y almacenamiento (Lovable Cloud)

Pide a Lovable (o ejecuta una sola vez en el editor SQL de Lovable Cloud) el siguiente script. Reutiliza el sistema de roles `user_roles` / `public.has_role` ya creado para la tienda:

```sql
-- 1. Tabla de fotos de la galería
CREATE TABLE IF NOT EXISTS public.gallery_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  src text NOT NULL,
  storage_path text,
  alt text NOT NULL,
  label text,
  category text NOT NULL CHECK (
    category IN ('futbol', 'basquet', 'fit', 'arqueros', 'sabado-familiar', 'general')
  ),
  published boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.gallery_photos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public reads published gallery photos" ON public.gallery_photos;
CREATE POLICY "Public reads published gallery photos"
  ON public.gallery_photos
  FOR SELECT
  TO anon, authenticated
  USING (published = true);

DROP POLICY IF EXISTS "Admins manage all gallery photos" ON public.gallery_photos;
CREATE POLICY "Admins manage all gallery photos"
  ON public.gallery_photos
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 2. Realtime para actualización automática en pestañas abiertas
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'gallery_photos'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.gallery_photos;
  END IF;
END $$;

-- 3. Bucket público `gallery` (solo administradores suben/modifican/borran)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'gallery',
  'gallery',
  true,
  8388608,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 8388608,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS "Public reads gallery bucket" ON storage.objects;
CREATE POLICY "Public reads gallery bucket"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'gallery');

DROP POLICY IF EXISTS "Admins insert gallery bucket" ON storage.objects;
CREATE POLICY "Admins insert gallery bucket"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'gallery' AND public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins update gallery bucket" ON storage.objects;
CREATE POLICY "Admins update gallery bucket"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'gallery' AND public.has_role(auth.uid(), 'admin'))
  WITH CHECK (bucket_id = 'gallery' AND public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins delete gallery bucket" ON storage.objects;
CREATE POLICY "Admins delete gallery bucket"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'gallery' AND public.has_role(auth.uid(), 'admin'));

-- 4. Seed inicial con las 12 fotos actuales del club (idempotente por src)
INSERT INTO public.gallery_photos (src, storage_path, alt, label, category, published, sort_order)
SELECT v.src, NULL, v.alt, v.label, v.category, true, v.sort_order
FROM (VALUES
  ('/__l5e/assets-v1/f294401f-2453-45fa-96da-93b36ff8a86d/deporte-04.jpg', 'Entrenamiento de Fútbol Sub 12 del Club Deportivo Gedeones', 'Fútbol Sub 12', 'futbol', 1),
  ('/__l5e/assets-v1/208834db-5e1f-4ab3-a089-d08e4c24e2ef/deporte-05.jpg', 'Práctica de Básquet Femenino en gimnasio del Club Deportivo Gedeones', 'Básquet Femenino', 'basquet', 2),
  ('/__l5e/assets-v1/b8c694d3-c1d7-4f50-b880-c7be67a8e085/deporte-06.jpg', 'Sesión de entrenamiento funcional Gedeones Fit', 'Gedeones Fit', 'fit', 3),
  ('/__l5e/assets-v1/e8b86a13-d3bf-482d-ae2e-3ff327d06a18/deporte-07.jpg', 'Entrenamiento específico de arqueros del Club Deportivo Gedeones', 'Arqueros', 'arqueros', 4),
  ('/__l5e/assets-v1/d35c17a4-6ade-4d1c-a7d3-42c47f28b13b/deporte-08.jpg', 'Actividad deportiva de Sábado familiar en el Club Deportivo Gedeones', 'Sábado familiar', 'sabado-familiar', 5),
  ('/__l5e/assets-v1/dce25193-e1d7-4b40-ba93-e4e8ec938940/deporte-09.jpg', 'Equipo de Básquet Femenino del Club Deportivo Gedeones en cancha', 'Básquet Femenino', 'basquet', 6),
  ('/__l5e/assets-v1/8a8c2559-6a87-492d-8c92-9fff45204db7/deporte-10.jpg', 'Entrenamiento de Fútbol Sub 10 del Club Deportivo Gedeones', 'Fútbol Sub 10', 'futbol', 7),
  ('/__l5e/assets-v1/c356a126-1929-49f3-94f4-a80b1b84534c/deporte-11.jpg', 'Circuito funcional de Gedeones Fit para apoderados y adultos', 'Gedeones Fit', 'fit', 8),
  ('/__l5e/assets-v1/9a129223-c081-45fb-b8f8-ac9ba0d1833f/deporte-12.jpg', 'Partido y entrenamiento de Fútbol Sub 14 del Club Deportivo Gedeones', 'Fútbol Sub 14', 'futbol', 9),
  ('/__l5e/assets-v1/f9ebb99c-064b-4745-be56-22af492ac741/deporte-13.jpg', 'Jugadoras de Básquet Femenino practicando fundamentos en Gedeones', 'Básquet Femenino', 'basquet', 10),
  ('/__l5e/assets-v1/bd214eec-4949-4711-992d-a9c1e6fab4ee/deporte-14.jpg', 'Entrenamiento HIIT de Gedeones Fit en grupo', 'Gedeones Fit', 'fit', 11),
  ('/__l5e/assets-v1/bd8ba330-944c-449a-b119-0f6f2dee47a9/deporte-15.jpg', 'Familias participando en jornada de Sábado familiar en Gedeones', 'Sábado familiar', 'sabado-familiar', 12)
) AS v(src, alt, label, category, sort_order)
WHERE NOT EXISTS (
  SELECT 1 FROM public.gallery_photos gp WHERE gp.src = v.src
);
```

### Asignar rol de administrador a otra persona (SQL de un solo uso)

Primero crea el usuario en **Authentication → Users** (nunca escribas contraseñas en SQL) y luego ejecuta:

```sql
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::public.app_role
FROM auth.users
WHERE email = '<CORREO_ADMIN>'
ON CONFLICT (user_id, role) DO NOTHING;
```
