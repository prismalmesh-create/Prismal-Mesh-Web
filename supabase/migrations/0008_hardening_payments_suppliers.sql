-- 0008: Endurecimiento de pagos, stock, permisos de service_role, productos y contabilidad de aliados.
-- Migración idempotente y compatible con datos existentes. No toca el candado de registros (0007).

-- 1) Permisos explícitos para service_role (evita 42501 al recrear la BD desde migraciones).
grant usage on schema public to service_role;
grant select on table public.admins to service_role;
grant select, insert, update, delete on table public.suppliers to service_role;
grant select, insert, update, delete on table public.altas_permitidas to service_role;
grant select on table public.supplier_payouts to service_role;
grant select, insert, update on table public.orders to service_role;
grant select, update on table public.products to service_role;

-- 2) Restricciones en productos: precio positivo, categoría válida y URLs seguras de fotos.
alter table public.products drop constraint if exists products_price_check;
alter table public.products drop constraint if exists products_price_positive_check;
alter table public.products add constraint products_price_positive_check check (price > 0);

alter table public.products drop constraint if exists products_category_check;
alter table public.products add constraint products_category_check
  check (category in ('tecnologia', 'belleza', 'estilo-de-vida'));

-- Helper SECURITY DEFINER para verificar si el dueño de un producto está activo (sin exponer suppliers a anon).
create or replace function public.is_supplier_active(p_supplier_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_supplier_id is null
      or exists (select 1 from public.suppliers where id = p_supplier_id and activo = true);
$$;
revoke all on function public.is_supplier_active(uuid) from public;
grant execute on function public.is_supplier_active(uuid) to anon, authenticated, service_role;

-- Actualizar política de lectura pública: si un aliado se desactiva, sus productos dejan de mostrarse.
drop policy if exists "products_select" on public.products;
create policy "products_select" on public.products
  for select to anon, authenticated
  using (
    (active and (select public.is_supplier_active(supplier_id)))
    or (select public.is_admin())
    or (supplier_id is not null and supplier_id = (select public.my_supplier_id()))
  );

-- Los aliados no deben borrar productos en duro (pueden ocultarlos con active = false).
drop policy if exists "products_supplier_delete" on public.products;

-- Guard para aliados: no pueden alterar sort_order/id ni inyectar URLs externas en images[].
create or replace function public.products_supplier_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  img text;
begin
  if not (select public.is_admin()) and auth.uid() is not null then
    if tg_op = 'INSERT' then
      new.sort_order := 1000;
    else
      new.sort_order := old.sort_order;
      new.id := old.id;
    end if;

    if coalesce(array_length(new.images, 1), 0) > 12 then
      raise exception 'Máximo 12 fotos por producto.';
    end if;

    foreach img in array coalesce(new.images, '{}'::text[]) loop
      if img !~ '^https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/product-images/' then
        raise exception 'URL de imagen no permitida.';
      end if;
    end loop;
  end if;
  return new;
end;
$$;

-- Al desactivar un aliado, ocultar automáticamente sus productos activos.
create or replace function public.deactivate_supplier_products()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.activo = true and new.activo = false then
    update public.products
       set active = false, updated_at = now()
     where supplier_id = new.id and active = true;
  end if;
  return new;
end;
$$;
revoke all on function public.deactivate_supplier_products() from public, anon, authenticated;

drop trigger if exists suppliers_deactivate_products on public.suppliers;
create trigger suppliers_deactivate_products
  after update of activo on public.suppliers
  for each row execute function public.deactivate_supplier_products();

-- 3) Endurecimiento de pedidos y liquidación atómica de pagos (evita regresiones de estado y doble descuento).
alter table public.orders
  add column if not exists stock_deducted boolean not null default false,
  add column if not exists review_reason text;

alter table public.orders drop constraint if exists orders_review_reason_check;
alter table public.orders add constraint orders_review_reason_check
  check (review_reason is null or review_reason in ('amount_mismatch', 'currency_mismatch', 'out_of_stock'));

-- Pedidos ya pagados previamente se marcan como descontados para evitar doble descuento ante reenvíos.
update public.orders
   set stock_deducted = true
 where status = 'paid' and stock_deducted = false;

-- Descuento de stock determinístico (agrupa duplicados, ordena por id para evitar deadlocks y valida qty > 0).
create or replace function public.descontar_stock(p_items jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  rec record;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Lista de productos inválida';
  end if;

  for rec in
    select it->>'id' as product_id, sum((it->>'qty')::int) as qty
      from jsonb_array_elements(p_items) as it
     group by it->>'id'
     order by it->>'id'
  loop
    if rec.product_id is null or rec.qty is null or rec.qty <= 0 then
      raise exception 'Cantidad inválida para %', coalesce(rec.product_id, '(vacío)');
    end if;

    update public.products
       set stock = stock - rec.qty
     where id = rec.product_id and stock >= rec.qty;

    if not found then
      raise exception 'Sin stock suficiente para %', rec.product_id;
    end if;
  end loop;
end;
$$;
revoke all on function public.descontar_stock(jsonb) from public, anon, authenticated;
grant execute on function public.descontar_stock(jsonb) to service_role;

-- Liquidación atómica de avisos de Mercado Pago en una sola transacción con bloqueo de fila (FOR UPDATE).
create or replace function public.procesar_pago_mp(
  p_order_id uuid,
  p_payment_id text,
  p_mp_status text,
  p_new_status text,
  p_amount numeric,
  p_currency text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
begin
  select *
    into v_order
    from public.orders
   where id = p_order_id
     for update;

  if not found then
    return 'not_found';
  end if;

  -- Estado terminal: un reembolso/contracargo nunca vuelve atrás.
  if v_order.status = 'refunded' then
    return 'ignored_terminal';
  end if;

  -- Un pedido ya pagado nunca regresa a pending/failed por un intento viejo o fuera de orden.
  -- Solo puede pasar a refunded si corresponde al mismo pago aprobado.
  if v_order.status = 'paid' then
    if p_new_status = 'refunded' and (v_order.mp_payment_id is null or v_order.mp_payment_id = p_payment_id) then
      update public.orders
         set status = 'refunded',
             mp_status = p_mp_status,
             updated_at = now()
       where id = p_order_id;
      return 'refunded';
    end if;
    return 'ignored_already_paid';
  end if;

  -- Un pedido marcado para revisión manual no debe pasar a paid automáticamente al reintentar webhook.
  if v_order.status = 'review' then
    if p_new_status = 'refunded' and (v_order.mp_payment_id is null or v_order.mp_payment_id = p_payment_id) then
      update public.orders
         set status = 'refunded',
             mp_status = p_mp_status,
             updated_at = now()
       where id = p_order_id;
      return 'refunded';
    end if;
    return 'ignored_review';
  end if;

  -- Transición a pago aprobado: validar moneda, monto exacto en centavos y descontar stock atómicamente.
  if p_new_status = 'paid' then
    if upper(coalesce(p_currency, '')) <> 'MXN' then
      update public.orders
         set status = 'review',
             review_reason = 'currency_mismatch',
             mp_status = p_mp_status,
             mp_payment_id = p_payment_id,
             updated_at = now()
       where id = p_order_id;
      return 'review_currency';
    end if;

    if round(coalesce(p_amount, -1) * 100) <> round(v_order.total * 100) then
      update public.orders
         set status = 'review',
             review_reason = 'amount_mismatch',
             mp_status = p_mp_status,
             mp_payment_id = p_payment_id,
             updated_at = now()
       where id = p_order_id;
      return 'review_amount';
    end if;

    if not v_order.stock_deducted then
      begin
        perform public.descontar_stock(v_order.items);
      exception when others then
        update public.orders
           set status = 'review',
               review_reason = 'out_of_stock',
               mp_status = p_mp_status,
               mp_payment_id = p_payment_id,
               updated_at = now()
         where id = p_order_id;
        return 'review_stock';
      end;
    end if;

    update public.orders
       set status = 'paid',
           stock_deducted = true,
           review_reason = null,
           mp_status = p_mp_status,
           mp_payment_id = p_payment_id,
           updated_at = now()
     where id = p_order_id;
    return 'paid';
  end if;

  -- Estados no pagados sobre pedidos pending/failed.
  update public.orders
     set status = p_new_status,
         mp_status = p_mp_status,
         mp_payment_id = p_payment_id,
         updated_at = now()
   where id = p_order_id;
  return 'updated';
end;
$$;
revoke all on function public.procesar_pago_mp(uuid, text, text, text, numeric, text) from public, anon, authenticated;
grant execute on function public.procesar_pago_mp(uuid, text, text, text, numeric, text) to service_role;

-- 4) Limitación de frecuencia (rate limiting) para create-checkout en Postgres (sin dependencias externas).
create table if not exists public.checkout_rate_limits (
  key text primary key,
  hits integer not null default 1,
  window_start timestamptz not null default now()
);
alter table public.checkout_rate_limits enable row level security;
revoke all on table public.checkout_rate_limits from anon, authenticated;
grant select, insert, update, delete on table public.checkout_rate_limits to service_role;

create or replace function public.check_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hits integer;
  v_window interval := make_interval(secs => greatest(p_window_seconds, 1));
begin
  -- Limpieza oportunista de ventanas antiguas (> 1 día) para evitar crecimiento indefinido.
  delete from public.checkout_rate_limits
   where window_start < now() - interval '1 day';

  insert into public.checkout_rate_limits (key, hits, window_start)
  values (p_key, 1, now())
  on conflict (key) do update
    set hits = case
          when public.checkout_rate_limits.window_start < now() - v_window then 1
          else public.checkout_rate_limits.hits + 1
        end,
        window_start = case
          when public.checkout_rate_limits.window_start < now() - v_window then now()
          else public.checkout_rate_limits.window_start
        end
  returning hits into v_hits;

  return v_hits <= p_limit;
end;
$$;
revoke all on function public.check_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, integer, integer) to service_role;

-- 5) Contabilidad exacta de aliados en SQL (sin truncar por LIMIT y respetando comisión congelada por línea).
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
     and o.delivery_status <> 'cancelado'
     and (select public.my_supplier_id()) is not null
     and (
       it->>'supplier_id' = (select public.my_supplier_id())::text
       or (it->>'supplier_id' is null
           and o.created_at < '2026-12-31T00:00:00Z'::timestamptz
           and exists (select 1 from public.products p
                        where p.id = it->>'id' and p.supplier_id = (select public.my_supplier_id())))
     )
   order by o.created_at desc
   limit 500;
$$;
revoke all on function public.mis_ventas() from public, anon;
grant execute on function public.mis_ventas() to authenticated;

create or replace function public.mi_resumen_ventas()
returns table (piezas bigint, vendido numeric, tu_parte numeric, pagado numeric, saldo numeric)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (
    select id, comision
      from public.suppliers
     where id = (select public.my_supplier_id())
     limit 1
  ),
  ventas as (
    select me.id,
           coalesce(sum((it->>'qty')::bigint), 0) as piezas,
           coalesce(sum((it->>'qty')::numeric * (it->>'price')::numeric), 0) as vendido,
           coalesce(sum(
             (it->>'qty')::numeric * (it->>'price')::numeric
             * (1 - coalesce((it->>'supplier_commission')::numeric, me.comision) / 100.0)
           ), 0) as tu_parte
      from me
      left join public.orders o
        on o.status = 'paid' and o.delivery_status <> 'cancelado'
      left join lateral jsonb_array_elements(o.items) it
        on it->>'supplier_id' = me.id::text
        or (it->>'supplier_id' is null
            and o.created_at < '2026-12-31T00:00:00Z'::timestamptz
            and exists (select 1 from public.products p where p.id = it->>'id' and p.supplier_id = me.id))
     group by me.id
  ),
  pagos as (
    select me.id, coalesce(sum(sp.monto), 0) as pagado
      from me
      left join public.supplier_payouts sp on sp.supplier_id = me.id
     group by me.id
  )
  select v.piezas,
         round(v.vendido, 2) as vendido,
         round(v.tu_parte, 2) as tu_parte,
         round(coalesce(p.pagado, 0), 2) as pagado,
         round(v.tu_parte - coalesce(p.pagado, 0), 2) as saldo
    from ventas v
    left join pagos p on p.id = v.id;
$$;
revoke all on function public.mi_resumen_ventas() from public, anon;
grant execute on function public.mi_resumen_ventas() to authenticated;

create or replace function public.resumen_aliados()
returns table (supplier_id uuid, piezas bigint, vendido numeric, su_parte numeric, pagado numeric, saldo numeric)
language sql
stable
security definer
set search_path = ''
as $$
  with ventas as (
    select s.id as supplier_id,
           coalesce(sum((it->>'qty')::bigint), 0) as piezas,
           coalesce(sum((it->>'qty')::numeric * (it->>'price')::numeric), 0) as vendido,
           coalesce(sum(
             (it->>'qty')::numeric * (it->>'price')::numeric
             * (1 - coalesce((it->>'supplier_commission')::numeric, s.comision) / 100.0)
           ), 0) as su_parte
      from public.suppliers s
      left join public.orders o
        on o.status = 'paid' and o.delivery_status <> 'cancelado'
      left join lateral jsonb_array_elements(o.items) it
        on it->>'supplier_id' = s.id::text
        or (it->>'supplier_id' is null
            and o.created_at < '2026-12-31T00:00:00Z'::timestamptz
            and exists (select 1 from public.products p where p.id = it->>'id' and p.supplier_id = s.id))
     where (select public.is_admin())
     group by s.id
  ),
  pagos as (
    select sp.supplier_id, coalesce(sum(sp.monto), 0) as pagado
      from public.supplier_payouts sp
     where (select public.is_admin())
     group by sp.supplier_id
  )
  select v.supplier_id,
         v.piezas,
         round(v.vendido, 2) as vendido,
         round(v.su_parte, 2) as su_parte,
         round(coalesce(p.pagado, 0), 2) as pagado,
         round(v.su_parte - coalesce(p.pagado, 0), 2) as saldo
    from ventas v
    left join pagos p on p.supplier_id = v.supplier_id;
$$;
revoke all on function public.resumen_aliados() from public, anon;
grant execute on function public.resumen_aliados() to authenticated;
