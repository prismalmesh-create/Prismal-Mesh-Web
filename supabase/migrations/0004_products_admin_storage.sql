-- Productos, administradores, función de stock y bucket de fotos.
-- Ya está aplicada en el proyecto prismal-mesh-store; se guarda aquí como respaldo
-- por si algún día hay que recrear la base de datos (ejecutar en el editor SQL de Supabase).

-- ADMINISTRADORES: usuarios de Supabase Auth que pueden editar la tienda.
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
revoke all on table public.admins from anon, authenticated;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated, service_role;

-- PRODUCTOS
create table if not exists public.products (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]*$'),
  name text not null check (length(name) between 1 and 120),
  description text not null default '' check (length(description) <= 1000),
  price numeric(10,2) not null check (price >= 0),         -- pesos MXN
  category text not null,                                  -- tecnologia | belleza | estilo-de-vida
  images text[] not null default '{}',                     -- URLs de fotos; la primera es la principal
  stock integer not null default 0 check (stock >= 0),
  active boolean not null default true,                    -- false = oculto en la tienda
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

alter table public.products enable row level security;

-- Cualquiera ve los productos activos; el admin ve todos.
drop policy if exists "products_select" on public.products;
create policy "products_select" on public.products
  for select to anon, authenticated
  using (active or (select public.is_admin()));

drop policy if exists "products_admin_insert" on public.products;
create policy "products_admin_insert" on public.products
  for insert to authenticated
  with check ((select public.is_admin()));

drop policy if exists "products_admin_update" on public.products;
create policy "products_admin_update" on public.products
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "products_admin_delete" on public.products;
create policy "products_admin_delete" on public.products
  for delete to authenticated
  using ((select public.is_admin()));

grant select on table public.products to anon, authenticated;
grant insert, update, delete on table public.products to authenticated;
grant select, update on table public.products to service_role;

-- Descuenta stock de forma atómica (todo o nada). Solo la usan las funciones del servidor.
-- p_items: [{"id": "tec-cargador", "qty": 2}, ...]
create or replace function public.descontar_stock(p_items jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  it jsonb;
begin
  for it in select * from jsonb_array_elements(p_items) loop
    update public.products
       set stock = stock - (it->>'qty')::int
     where id = it->>'id' and stock >= (it->>'qty')::int;
    if not found then
      raise exception 'Sin stock suficiente para %', it->>'id';
    end if;
  end loop;
end;
$$;
revoke all on function public.descontar_stock(jsonb) from public, anon, authenticated;
grant execute on function public.descontar_stock(jsonb) to service_role;

-- FOTOS: bucket público para leer; solo el admin sube, cambia o borra.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "product_images_admin_insert" on storage.objects;
create policy "product_images_admin_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'product-images' and (select public.is_admin()));

drop policy if exists "product_images_admin_update" on storage.objects;
create policy "product_images_admin_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'product-images' and (select public.is_admin()))
  with check (bucket_id = 'product-images' and (select public.is_admin()));

drop policy if exists "product_images_admin_delete" on storage.objects;
create policy "product_images_admin_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'product-images' and (select public.is_admin()));

-- CATÁLOGO INICIAL. Stock inicial: 10 por producto.
insert into public.products (id, name, description, price, category, stock, sort_order) values
  ('tec-audifonos', 'Audífonos inalámbricos', 'Bluetooth, con estuche de carga.', 599, 'tecnologia', 10, 1),
  ('tec-cargador', 'Cargador rápido USB-C', 'Para celular y tableta.', 349, 'tecnologia', 10, 2),
  ('bel-serum', 'Sérum facial', 'Hidratación diaria para todo tipo de piel.', 429, 'belleza', 10, 3),
  ('bel-fragancia', 'Fragancia de autor', 'Frasco de 50 ml.', 799, 'belleza', 10, 4),
  ('vida-vela', 'Vela aromática', 'Cera vegetal, 40 horas de duración.', 249, 'estilo-de-vida', 10, 5),
  ('vida-organizador', 'Organizador de escritorio', 'Madera y metal, tres compartimentos.', 389, 'estilo-de-vida', 10, 6),
  ('prueba', 'Producto de prueba', 'Solo para probar el pago. Se quitará antes del lanzamiento.', 10, 'estilo-de-vida', 10, 99)
on conflict (id) do nothing;
