create type public.app_role as enum ('admin');

create table public.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  primary key (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users can view their own roles" on public.user_roles
for select to authenticated using ((select auth.uid()) = user_id);

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  category text not null check (category in ('futbol','basquet','fit','accesorios')),
  brand_label text,
  short_description text,
  long_description text,
  price_clp integer check (price_clp is null or (price_clp >= 0 and price_clp <= 10000000)),
  sizes text[] not null default '{}',
  status text not null default 'disponible' check (status in ('disponible','agotado')),
  published boolean not null default false,
  featured boolean not null default false,
  sort_order integer not null default 0,
  images jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.products to anon;
grant select, insert, update, delete on public.products to authenticated;
grant all on public.products to service_role;

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = public
as $$ begin new.updated_at = now(); return new; end; $$;
create trigger trg_products_updated_at before update on public.products
for each row execute function public.set_updated_at();

alter table public.products enable row level security;
create policy "Public can read published products" on public.products
for select to anon using (published = true);
create policy "Users read published, admins read all" on public.products
for select to authenticated using (published = true or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can insert products" on public.products
for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can update products" on public.products
for update to authenticated using ((select public.has_role((select auth.uid()), 'admin')))
with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can delete products" on public.products
for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create policy "Public can view product images" on storage.objects
for select to public using (bucket_id = 'product-images');
create policy "Admins can upload product images" on storage.objects
for insert to authenticated with check (bucket_id = 'product-images' and (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can update product images" on storage.objects
for update to authenticated using (bucket_id = 'product-images' and (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can delete product images" on storage.objects
for delete to authenticated using (bucket_id = 'product-images' and (select public.has_role((select auth.uid()), 'admin')));

insert into public.products (slug, name, category, brand_label, short_description, price_clp, sizes, status, published, featured, sort_order) values
  ('camiseta-futbol','Camiseta oficial de fútbol','futbol','Club Deportivo','Temporada 2027, tela respirable con escudo bordado.',null,array['6','8','10','12','14','S','M','L','XL'],'disponible',true,true,1),
  ('camiseta-basquet-fundadoras','Camiseta Básquet Femenino · Edición Fundadoras','basquet','Edición Fundadoras','Edición limitada de la primera generación.',null,array['10','12','14','XS','S','M','L'],'disponible',true,true,2),
  ('polera-fit','Polera Gedeones Fit','fit','Entrena en familia','Secado rápido para tus entrenamientos funcionales.',null,array['S','M','L','XL','XXL'],'disponible',true,true,3),
  ('pack-poleron-botella','Pack polerón + botella','accesorios','Club Deportivo','Polerón de algodón y botella térmica del club.',null,array['S','M','L','XL'],'disponible',true,true,4),
  ('short-futbol','Short oficial de fútbol','futbol','Club Deportivo','Short azul marino de competencia.',null,array['6','8','10','12','14','S','M','L'],'disponible',true,false,5),
  ('jockey','Jockey Gedeones','accesorios','Club Deportivo','Bordado naranjo, talla ajustable.',null,array['Única'],'disponible',true,false,6)
on conflict (slug) do nothing;