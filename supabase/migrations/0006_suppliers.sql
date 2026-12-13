-- Aliados (negocios que venden en consignación desde /proveedor).
-- Cada aliado tiene un usuario de Supabase Auth, sube sus productos (se publican al instante)
-- y ve sus ventas. Prismal Mesh cobra todo y le paga su parte menos la comisión.

create table if not exists public.suppliers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users (id) on delete set null,
  nombre text not null check (length(nombre) between 1 and 80),
  punto text,                                   -- id del punto de recogida que atiende (src/lib/puntos.ts), opcional
  comision numeric(5,2) not null default 30 check (comision between 0 and 100), -- % que se queda Prismal Mesh
  activo boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.suppliers enable row level security;
revoke all on table public.suppliers from anon;
grant select, insert, update, delete on table public.suppliers to authenticated;
grant select on table public.suppliers to service_role;

-- Aliado del usuario que inició sesión (null si no es aliado o está inactivo).
create or replace function public.my_supplier_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.suppliers where user_id = (select auth.uid()) and activo limit 1;
$$;
revoke all on function public.my_supplier_id() from public;
grant execute on function public.my_supplier_id() to anon, authenticated, service_role;

drop policy if exists "suppliers_admin" on public.suppliers;
create policy "suppliers_admin" on public.suppliers
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "suppliers_self_read" on public.suppliers;
create policy "suppliers_self_read" on public.suppliers
  for select to authenticated
  using (user_id = (select auth.uid()));

-- Productos de aliados
alter table public.products add column if not exists supplier_id uuid references public.suppliers (id) on delete set null;
create index if not exists products_supplier_idx on public.products (supplier_id);

drop policy if exists "products_select" on public.products;
create policy "products_select" on public.products
  for select to anon, authenticated
  using (active or (select public.is_admin()) or (supplier_id is not null and supplier_id = (select public.my_supplier_id())));

drop policy if exists "products_supplier_insert" on public.products;
create policy "products_supplier_insert" on public.products
  for insert to authenticated
  with check (supplier_id is not null and supplier_id = (select public.my_supplier_id()));

drop policy if exists "products_supplier_update" on public.products;
create policy "products_supplier_update" on public.products
  for update to authenticated
  using (supplier_id is not null and supplier_id = (select public.my_supplier_id()))
  with check (supplier_id is not null and supplier_id = (select public.my_supplier_id()));

drop policy if exists "products_supplier_delete" on public.products;
create policy "products_supplier_delete" on public.products
  for delete to authenticated
  using (supplier_id is not null and supplier_id = (select public.my_supplier_id()));

-- Un aliado no puede cambiar el orden de la tienda ni el id de un producto.
create or replace function public.products_supplier_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not (select public.is_admin()) and auth.uid() is not null then
    if tg_op = 'INSERT' then
      new.sort_order := 1000;
    else
      new.sort_order := old.sort_order;
      new.id := old.id;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists products_supplier_guard on public.products;
create trigger products_supplier_guard
  before insert or update on public.products
  for each row execute function public.products_supplier_guard();

-- Fotos de aliados: solo en su carpeta sup/<id_aliado>/
drop policy if exists "product_images_supplier_insert" on storage.objects;
create policy "product_images_supplier_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'product-images'
    and (storage.foldername(name))[1] = 'sup'
    and (storage.foldername(name))[2] = (select public.my_supplier_id())::text
  );

drop policy if exists "product_images_supplier_delete" on storage.objects;
create policy "product_images_supplier_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'product-images'
    and (storage.foldername(name))[1] = 'sup'
    and (storage.foldername(name))[2] = (select public.my_supplier_id())::text
  );

-- Pagos que Prismal Mesh le hace a cada aliado.
create table if not exists public.supplier_payouts (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers (id) on delete cascade,
  monto numeric(10,2) not null check (monto > 0),
  nota text check (length(nota) <= 200),
  created_at timestamptz not null default now()
);
alter table public.supplier_payouts enable row level security;
revoke all on table public.supplier_payouts from anon;
grant select, insert, update, delete on table public.supplier_payouts to authenticated;

drop policy if exists "payouts_admin" on public.supplier_payouts;
create policy "payouts_admin" on public.supplier_payouts
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "payouts_self_read" on public.supplier_payouts;
create policy "payouts_self_read" on public.supplier_payouts
  for select to authenticated
  using (supplier_id = (select public.my_supplier_id()));

-- Ventas del aliado que inició sesión: solo sus productos de pedidos pagados, sin datos del cliente.
create or replace function public.mis_ventas()
returns table (fecha timestamptz, folio text, producto text, cantidad int, precio numeric, punto text, entrega text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.created_at,
         upper(left(o.id::text, 6)),
         it->>'name',
         (it->>'qty')::int,
         (it->>'price')::numeric,
         o.customer->>'punto',
         o.delivery_status
    from public.orders o
    cross join lateral jsonb_array_elements(o.items) it
   where o.status = 'paid'
     and (select public.my_supplier_id()) is not null
     and (
       it->>'supplier_id' = (select public.my_supplier_id())::text
       or (it->>'supplier_id' is null
           and exists (select 1 from public.products p
                        where p.id = it->>'id' and p.supplier_id = (select public.my_supplier_id())))
     )
   order by o.created_at desc
   limit 1000;
$$;
revoke all on function public.mis_ventas() from public, anon;
grant execute on function public.mis_ventas() to authenticated;
