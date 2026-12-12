-- Logística: estado de entrega de cada pedido y acceso del panel /admin a los pedidos.

alter table public.orders
  add column if not exists delivery_status text not null default 'pendiente',
  add column if not exists delivery_notes text,
  add column if not exists delivered_at timestamptz;

alter table public.orders drop constraint if exists orders_delivery_status_check;
alter table public.orders add constraint orders_delivery_status_check
  check (delivery_status in ('pendiente', 'preparando', 'en_camino', 'entregado', 'no_entregado', 'cancelado'));

create index if not exists orders_created_at_idx on public.orders (created_at desc);

-- Los administradores (tabla admins, función is_admin) pueden ver los pedidos...
grant select on table public.orders to authenticated;
-- ...y cambiar SOLO los datos de entrega. El estado del pago, el total, los productos
-- y los datos del cliente siguen siendo de solo lectura (los escriben las funciones del servidor).
grant update (delivery_status, delivery_notes, delivered_at, updated_at) on table public.orders to authenticated;

drop policy if exists "admins leen pedidos" on public.orders;
create policy "admins leen pedidos" on public.orders
  for select to authenticated
  using ((select public.is_admin()));

drop policy if exists "admins actualizan entrega" on public.orders;
create policy "admins actualizan entrega" on public.orders
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
