# Guía de configuración y uso · Administrador de la Tienda

Esta guía explica cómo habilitar la base de datos segura de la tienda en **Lovable Cloud / Supabase**, crear el primer usuario administrador y gestionar productos sin tocar código.

> **Seguridad:** jamás guardes contraseñas ni claves privadas en el repositorio. Todos los permisos se aplican en el servidor mediante **Auth + Row Level Security (RLS)**.

---

## Paso 1 · Aplicar el esquema SQL en Lovable Cloud (una sola vez)

Este proyecto está conectado a **Lovable**, que gestiona las migraciones de base de datos. Abre tu proyecto en **Lovable** (o el **SQL Editor** de Supabase Cloud) y ejecuta el siguiente SQL (o pégalo como solicitud en Lovable para que cree la migración oficial):

```sql
-- 1. Enum de roles y tabla de roles (solo lectura propia; nadie puede autoasignarse rol)
create type public.app_role as enum ('admin');

create table public.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  primary key (user_id, role)
);

alter table public.user_roles enable row level security;

create policy "Users can view their own roles"
on public.user_roles
for select
to authenticated
using (auth.uid() = user_id);

-- 2. Función SECURITY DEFINER para validar rol sin recursión RLS
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = _user_id
      and role = _role
  );
$$;

-- 3. Tabla de productos de la tienda
create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  category text not null check (category in ('futbol', 'basquet', 'fit', 'accesorios')),
  brand_label text,
  short_description text,
  long_description text,
  price_clp integer check (price_clp is null or (price_clp >= 0 and price_clp <= 10000000)),
  sizes text[] not null default '{}',
  status text not null default 'disponible' check (status in ('disponible', 'agotado')),
  published boolean not null default false,
  featured boolean not null default false,
  sort_order integer not null default 0,
  images jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_products_updated_at
before update on public.products
for each row execute function public.set_updated_at();

alter table public.products enable row level security;

-- Lectura pública solo de productos publicados
create policy "Public can read published products"
on public.products
for select
to anon, authenticated
using (published = true);

-- Administración total solo para rol admin
create policy "Admins can read all products"
on public.products
for select
to authenticated
using (public.has_role(auth.uid(), 'admin'));

create policy "Admins can insert products"
on public.products
for insert
to authenticated
with check (public.has_role(auth.uid(), 'admin'));

create policy "Admins can update products"
on public.products
for update
to authenticated
using (public.has_role(auth.uid(), 'admin'))
with check (public.has_role(auth.uid(), 'admin'));

create policy "Admins can delete products"
on public.products
for delete
to authenticated
using (public.has_role(auth.uid(), 'admin'));

-- 4. Bucket PRIVADO de imágenes de productos (el servidor entrega URLs firmadas temporales;
--    listado y escritura solo para administradores, compatible con espacios de Lovable Cloud)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

create policy "Admins can view product images"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'product-images'
  and public.has_role(auth.uid(), 'admin')
);

create policy "Admins can upload product images"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'product-images'
  and public.has_role(auth.uid(), 'admin')
);

create policy "Admins can update product images"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'product-images'
  and public.has_role(auth.uid(), 'admin')
);

create policy "Admins can delete product images"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'product-images'
  and public.has_role(auth.uid(), 'admin')
);

-- 5. Seed inicial con los 6 productos oficiales del club
insert into public.products (slug, name, category, brand_label, short_description, price_clp, sizes, status, published, featured, sort_order)
values
  ('camiseta-futbol', 'Camiseta oficial de fútbol', 'futbol', 'Club Deportivo', 'Temporada 2027, tela respirable con escudo bordado.', null, array['6','8','10','12','14','S','M','L','XL'], 'disponible', true, true, 1),
  ('camiseta-basquet-fundadoras', 'Camiseta Básquet Femenino · Edición Fundadoras', 'basquet', 'Edición Fundadoras', 'Edición limitada de la primera generación.', null, array['10','12','14','XS','S','M','L'], 'disponible', true, true, 2),
  ('polera-fit', 'Polera Gedeones Fit', 'fit', 'Entrena en familia', 'Secado rápido para tus entrenamientos funcionales.', null, array['S','M','L','XL','XXL'], 'disponible', true, true, 3),
  ('pack-poleron-botella', 'Pack polerón + botella', 'accesorios', 'Club Deportivo', 'Polerón de algodón y botella térmica del club.', null, array['S','M','L','XL'], 'disponible', true, true, 4),
  ('short-futbol', 'Short oficial de fútbol', 'futbol', 'Club Deportivo', 'Short azul marino de competencia.', null, array['6','8','10','12','14','S','M','L'], 'disponible', true, false, 5),
  ('jockey', 'Jockey Gedeones', 'accesorios', 'Club Deportivo', 'Bordado naranjo, talla ajustable.', null, array['Única'], 'disponible', true, false, 6)
on conflict (slug) do nothing;
```

---

## Paso 2 · Crear el usuario administrador (sin guardar contraseñas en código)

1. Abre **Lovable Cloud → Users / Authentication** (o **Supabase → Authentication → Users**).
2. Haz clic en **Invite user** (o **Add user**):
   - Ingresa el correo del administrador.
   - Si usas **Invite user**, el administrador recibirá un correo para definir su propia contraseña segura.
   - Si usas **Add user**, define una clave temporal y cámbiala de inmediato.

---

## Paso 3 · Asignar el rol `admin` (SQL de un solo uso)

En el **SQL Editor** de Supabase / Lovable Cloud, ejecuta una sola vez reemplazando `TU_CORREO@dominio.cl` por el correo del administrador:

```sql
insert into public.user_roles (user_id, role)
select id, 'admin'::public.app_role
from auth.users
where email = 'TU_CORREO@dominio.cl'
on conflict do nothing;
```

---

## Paso 4 · Deshabilitar el registro público (recomendado)

1. En **Authentication → Providers / Sign In Settings** de Supabase / Lovable Cloud:
   - Desactiva **Allow new users to sign up** (*Deshabilitar registro público*).
   - Activa **Leaked password protection** (protección contra contraseñas filtradas) si está disponible en tu plan.
   - *(Opcional)* Activa **MFA (doble factor)** para la cuenta administradora.
2. Incluso si alguien intentara crear una cuenta, no tendrá fila en `user_roles` y las políticas RLS rechazarán cualquier lectura o escritura administrativa.

---

## Paso 5 · Agregar otro administrador a futuro

1. Invita o crea el nuevo usuario en **Authentication → Users**.
2. Ejecuta nuevamente el SQL del **Paso 3** con el nuevo correo.

---

## Paso 6 · Manual rápido de uso del panel (`/admin/tienda`)

- **Acceso:** escribe directamente en el navegador `https://tu-sitio.lovable.app/admin/login` (no hay enlace público en el menú).
- **Cambiar un precio o marcar Agotado en 1 clic:** edita directamente el campo **Precio CLP** o **Estado** en la fila del producto y presiona **Guardar**. Si dejas el precio vacío, la tienda mostrará *"Consultar precio"* y un botón directo a WhatsApp.
- **Agregar un producto nuevo:** haz clic en **Agregar producto**, completa nombre, categoría, precio, tallas y arrastra tus fotos (se convierten automáticamente a WebP liviano). Activa **Publicado** para que sea visible y **Mostrar en la página principal** si quieres destacarlo en la Home.
- **Cambiar o reordenar fotos:** abre **Editar**, arrastra nuevas imágenes, usa la estrella (★) para elegir la principal o las flechas para cambiar el orden.
- **Ocultar un producto sin borrarlo:** apaga el interruptor **Publicado** (o elige **Despublicar** en el diálogo de eliminación).
- **Cerrar sesión:** haz clic en **Cerrar sesión** arriba a la derecha al terminar.

---

## Paso 7 · ¿Olvidaste la contraseña?

En **Authentication → Users** (Lovable Cloud / Supabase), busca el correo del administrador y haz clic en **Send password recovery** (enviar recuperación de contraseña). Recibirás un enlace oficial en tu correo para crear una contraseña nueva.
