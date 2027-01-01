-- 0011: Estado de entrega en_punto, PIN secreto de entrega de 4 dígitos, encargadas de mostrador (/punto/)
-- y corte automático de comisiones por punto de recolección.

-- 1) Agregar estado 'en_punto' (paquete ya entregado en el local asociado y listo para recoger).
alter table public.orders drop constraint if exists orders_delivery_status_check;
alter table public.orders add constraint orders_delivery_status_check
  check (delivery_status in ('pendiente', 'preparando', 'en_camino', 'en_punto', 'entregado', 'no_entregado', 'cancelado'));

-- 2) PIN secreto de 4 dígitos por pedido (solo visible al cliente en /pedidos/ y al admin; NUNCA en la etiqueta física).
alter table public.orders
  add column if not exists delivery_pin text not null
  default lpad((('x00' || left(replace(gen_random_uuid()::text, '-', ''), 6))::bit(32)::int % 10000)::text, 4, '0');

update public.orders
   set delivery_pin = lpad((('x00' || left(replace(gen_random_uuid()::text, '-', ''), 6))::bit(32)::int % 10000)::text, 4, '0')
 where delivery_pin is null or delivery_pin !~ '^\d{4}$';

-- 3) Actualizar consultar_pedido para incluir delivery_pin únicamente cuando el pedido está pagado y pendiente de recoger.
drop function if exists public.consultar_pedido(text, text);
create or replace function public.consultar_pedido(p_folio text, p_phone text)
returns table (
  folio text,
  created_at timestamptz,
  updated_at timestamptz,
  status text,
  delivery_status text,
  delivered_at timestamptz,
  total numeric,
  punto text,
  items jsonb,
  delivery_pin text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_folio text;
  v_phone text;
begin
  v_folio := lower(regexp_replace(trim(coalesce(p_folio, '')), '^#', ''));
  v_phone := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');

  if length(v_phone) = 12 and left(v_phone, 2) = '52' then
    v_phone := substr(v_phone, 3);
  elsif length(v_phone) = 13 and left(v_phone, 3) = '521' then
    v_phone := substr(v_phone, 4);
  end if;

  if v_folio !~ '^[0-9a-f]{6}([0-9a-f-]{0,30})?$' or v_phone !~ '^\d{10}$' then
    return;
  end if;

  return query
  select upper(left(o.id::text, 6)) as folio,
         o.created_at,
         o.updated_at,
         o.status,
         o.delivery_status,
         o.delivered_at,
         o.total,
         o.customer->>'punto' as punto,
         coalesce(
           (
             select jsonb_agg(
               jsonb_build_object(
                 'name', it->>'name',
                 'qty', (it->>'qty')::int,
                 'price', (it->>'price')::numeric
               )
             )
             from jsonb_array_elements(o.items) as it
           ),
           '[]'::jsonb
         ) as items,
         case
           when o.status = 'paid' and o.delivery_status in ('pendiente', 'preparando', 'en_camino', 'en_punto')
             then o.delivery_pin
           else null
         end as delivery_pin
    from public.orders o
   where o.id::text like v_folio || '%'
     and regexp_replace(coalesce(o.customer->>'phone', ''), '\D', '', 'g') in (v_phone, '52' || v_phone, '521' || v_phone)
   order by o.created_at desc
   limit 1;
end;
$$;

revoke all on function public.consultar_pedido(text, text) from public;
grant execute on function public.consultar_pedido(text, text) to anon, authenticated, service_role;

-- 4) Encargadas de mostrador en puntos de recogida (acceso aislado /punto/, sin ver precios, productos ni otros puntos).
create table if not exists public.pickup_staff (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  nombre text not null check (length(trim(nombre)) >= 2),
  punto text not null check (punto in ('san-nicolas', 'tepeaca', 'tecamachalco')),
  tarifa numeric not null default 10 check (tarifa >= 0 and tarifa <= 200),
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.pickup_staff enable row level security;
revoke all on table public.pickup_staff from anon;
grant select, insert, update, delete on table public.pickup_staff to authenticated, service_role;

drop policy if exists "admins_manage_pickup_staff" on public.pickup_staff;
create policy "admins_manage_pickup_staff"
  on public.pickup_staff
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "staff_read_own_profile" on public.pickup_staff;
create policy "staff_read_own_profile"
  on public.pickup_staff
  for select
  to authenticated
  using (user_id = auth.uid());

-- 5) Pagos de comisión realizados a cada punto de recogida (cortes semanales/quincenales).
create table if not exists public.pickup_payouts (
  id uuid primary key default gen_random_uuid(),
  punto text not null check (punto in ('san-nicolas', 'tepeaca', 'tecamachalco')),
  monto numeric not null check (monto > 0 and monto <= 100000),
  nota text not null default '',
  created_at timestamptz not null default now()
);

alter table public.pickup_payouts enable row level security;
revoke all on table public.pickup_payouts from anon;
grant select, insert, update, delete on table public.pickup_payouts to authenticated, service_role;

drop policy if exists "admins_manage_pickup_payouts" on public.pickup_payouts;
create policy "admins_manage_pickup_payouts"
  on public.pickup_payouts
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 6) Lista de pedidos del punto asignado (sin precios, sin teléfonos, sin nombres de productos y SIN delivery_pin).
drop function if exists public.pedidos_de_mi_punto();
create or replace function public.pedidos_de_mi_punto()
returns table (
  folio text,
  customer_name text,
  delivery_status text,
  created_at timestamptz,
  delivered_at timestamptz,
  pieces_count integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_staff public.pickup_staff%rowtype;
begin
  select * into v_staff
    from public.pickup_staff
   where user_id = auth.uid()
     and activo = true;

  if not found then
    return;
  end if;

  return query
  select
    upper(left(o.id::text, 6)) as folio,
    coalesce(o.customer->>'name', '') as customer_name,
    o.delivery_status,
    o.created_at,
    o.delivered_at,
    coalesce(
      (
        select sum(greatest(coalesce((it->>'qty')::int, 0), 0))::int
          from jsonb_array_elements(o.items) as it
      ),
      0
    ) as pieces_count
  from public.orders o
  where o.status = 'paid'
    and coalesce(o.customer->>'punto', '') = v_staff.punto
    and o.delivery_status in ('preparando', 'en_camino', 'en_punto', 'entregado')
  order by
    case o.delivery_status
      when 'en_punto' then 1
      when 'en_camino' then 2
      when 'preparando' then 3
      else 4
    end,
    coalesce(o.delivered_at, o.created_at) desc
  limit 80;
end;
$$;

revoke all on function public.pedidos_de_mi_punto() from public, anon;
grant execute on function public.pedidos_de_mi_punto() to authenticated;

-- 7) Buscar un pedido de mi punto por QR del cliente (PM:A7F3C2:4829), QR de bolsa (PM:A7F3C2) o folio manual.
--    Nunca devuelve el PIN; únicamente indica si el PIN embebido en el QR coincide (pin_verified = true).
drop function if exists public.buscar_pedido_en_punto(text);
create or replace function public.buscar_pedido_en_punto(p_code text)
returns table (
  found boolean,
  folio text,
  customer_name text,
  delivery_status text,
  delivered_at timestamptz,
  pieces_count integer,
  pin_verified boolean,
  message text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_staff public.pickup_staff%rowtype;
  v_raw text := trim(coalesce(p_code, ''));
  v_folio text;
  v_pin text := '';
  v_parts text[];
  v_o public.orders%rowtype;
begin
  select * into v_staff
    from public.pickup_staff
   where user_id = auth.uid()
     and activo = true;

  if not found then
    return query select false, null::text, null::text, null::text, null::timestamptz, 0, false, 'Cuenta sin permisos de mostrador.'::text;
    return;
  end if;

  if v_raw ~* '^pm:[0-9a-f]{6,36}(:\d{4})?$' then
    v_parts := string_to_array(v_raw, ':');
    v_folio := lower(v_parts[2]);
    v_pin := coalesce(v_parts[3], '');
  else
    v_folio := lower(regexp_replace(v_raw, '^#', ''));
  end if;

  if v_folio !~ '^[0-9a-f]{6}([0-9a-f-]{0,30})?$' then
    return query select false, null::text, null::text, null::text, null::timestamptz, 0, false, 'Código o folio inválido (son 6 caracteres, ej. A7F3C2).'::text;
    return;
  end if;

  select * into v_o
    from public.orders o
   where o.id::text like v_folio || '%'
     and o.status = 'paid'
     and coalesce(o.customer->>'punto', '') = v_staff.punto
   order by o.created_at desc
   limit 1;

  if not found then
    return query select false, null::text, null::text, null::text, null::timestamptz, 0, false, 'No encontramos ningún pedido pagado para este punto con ese folio.'::text;
    return;
  end if;

  return query
  select
    true,
    upper(left(v_o.id::text, 6)),
    coalesce(v_o.customer->>'name', ''),
    v_o.delivery_status,
    v_o.delivered_at,
    coalesce(
      (
        select sum(greatest(coalesce((it->>'qty')::int, 0), 0))::int
          from jsonb_array_elements(v_o.items) as it
      ),
      0
    ),
    (v_pin <> '' and v_pin = v_o.delivery_pin),
    case
      when v_o.delivery_status = 'entregado' then 'Este pedido ya fue entregado anteriormente.'
      when v_o.delivery_status = 'cancelado' then 'Este pedido fue cancelado.'
      when v_pin <> '' and v_pin <> v_o.delivery_pin then 'El QR no coincide con el PIN vigente. Pide el PIN de 4 dígitos al cliente.'
      when v_pin <> '' and v_pin = v_o.delivery_pin then 'PIN verificado por QR. Listo para entregar.'
      else 'Pide al cliente su PIN de 4 dígitos (en prismalmesh.com/pedidos/) para confirmar la entrega.'
    end;
end;
$$;

revoke all on function public.buscar_pedido_en_punto(text) from public, anon;
grant execute on function public.buscar_pedido_en_punto(text) to authenticated;

-- 8) Confirmar entrega en mostrador EXIGIENDO el PIN secreto de 4 dígitos del cliente (atómico FOR UPDATE).
drop function if exists public.entregar_en_punto(text);
drop function if exists public.entregar_en_punto(text, text);
create or replace function public.entregar_en_punto(p_code text, p_pin text default '')
returns table (
  ok boolean,
  folio text,
  customer_name text,
  delivered_at timestamptz,
  message text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_staff public.pickup_staff%rowtype;
  v_raw text := trim(coalesce(p_code, ''));
  v_folio text;
  v_pin text := regexp_replace(coalesce(p_pin, ''), '\D', '', 'g');
  v_parts text[];
  v_o public.orders%rowtype;
  v_now timestamptz := now();
begin
  select * into v_staff
    from public.pickup_staff
   where user_id = auth.uid()
     and activo = true;

  if not found then
    return query select false, null::text, null::text, null::timestamptz, 'Cuenta sin permisos de mostrador.'::text;
    return;
  end if;

  if v_raw ~* '^pm:[0-9a-f]{6,36}(:\d{4})?$' then
    v_parts := string_to_array(v_raw, ':');
    v_folio := lower(v_parts[2]);
    if v_pin = '' and array_length(v_parts, 1) >= 3 then
      v_pin := regexp_replace(coalesce(v_parts[3], ''), '\D', '', 'g');
    end if;
  else
    v_folio := lower(regexp_replace(v_raw, '^#', ''));
  end if;

  if v_folio !~ '^[0-9a-f]{6}([0-9a-f-]{0,30})?$' then
    return query select false, null::text, null::text, null::timestamptz, 'Folio inválido.'::text;
    return;
  end if;

  if v_pin !~ '^\d{4}$' then
    return query select false, upper(left(v_folio, 6)), null::text, null::timestamptz, 'Falta el PIN de 4 dígitos del cliente.'::text;
    return;
  end if;

  select * into v_o
    from public.orders o
   where o.id::text like v_folio || '%'
     and o.status = 'paid'
     and coalesce(o.customer->>'punto', '') = v_staff.punto
   order by o.created_at desc
   limit 1
   for update;

  if not found then
    return query select false, null::text, null::text, null::timestamptz, 'No encontramos ese pedido en este punto.'::text;
    return;
  end if;

  if v_o.delivery_status = 'entregado' then
    return query select false, upper(left(v_o.id::text, 6)), coalesce(v_o.customer->>'name', ''), v_o.delivered_at, 'Este pedido ya estaba marcado como entregado.'::text;
    return;
  end if;

  if v_o.delivery_status not in ('pendiente', 'preparando', 'en_camino', 'en_punto') then
    return query select false, upper(left(v_o.id::text, 6)), coalesce(v_o.customer->>'name', ''), null::timestamptz, 'Este pedido no se puede entregar en su estado actual.'::text;
    return;
  end if;

  if v_pin <> v_o.delivery_pin then
    return query select false, upper(left(v_o.id::text, 6)), coalesce(v_o.customer->>'name', ''), null::timestamptz, 'PIN incorrecto. Pide al cliente su PIN de 4 dígitos o escanea el QR de su celular.'::text;
    return;
  end if;

  update public.orders
     set delivery_status = 'entregado',
         delivered_at = v_now,
         updated_at = v_now
   where id = v_o.id;

  return query select true, upper(left(v_o.id::text, 6)), coalesce(v_o.customer->>'name', ''), v_now, '¡Entrega confirmada!'::text;
end;
$$;

revoke all on function public.entregar_en_punto(text, text) from public, anon;
grant execute on function public.entregar_en_punto(text, text) to authenticated;

-- 9) Resumen de entregas y comisiones para la encargada de mostrador (/punto/).
create or replace function public.mi_resumen_punto()
returns table (
  punto text,
  nombre text,
  tarifa numeric,
  listos bigint,
  entregados_mes bigint,
  entregados_total bigint,
  ganado numeric,
  pagado numeric,
  saldo numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_staff public.pickup_staff%rowtype;
  v_listos bigint;
  v_mes bigint;
  v_total bigint;
  v_pagado numeric;
begin
  select * into v_staff
    from public.pickup_staff
   where user_id = auth.uid()
     and activo = true;

  if not found then
    return;
  end if;

  select count(*) into v_listos
    from public.orders o
   where o.status = 'paid'
     and coalesce(o.customer->>'punto', '') = v_staff.punto
     and o.delivery_status in ('en_punto', 'en_camino');

  select count(*) into v_total
    from public.orders o
   where o.status = 'paid'
     and coalesce(o.customer->>'punto', '') = v_staff.punto
     and o.delivery_status = 'entregado';

  select count(*) into v_mes
    from public.orders o
   where o.status = 'paid'
     and coalesce(o.customer->>'punto', '') = v_staff.punto
     and o.delivery_status = 'entregado'
     and date_trunc('month', coalesce(o.delivered_at, o.updated_at)) = date_trunc('month', now());

  select coalesce(sum(p.monto), 0) into v_pagado
    from public.pickup_payouts p
   where p.punto = v_staff.punto;

  return query
  select
    v_staff.punto,
    v_staff.nombre,
    v_staff.tarifa,
    v_listos,
    v_mes,
    v_total,
    round((v_total * v_staff.tarifa)::numeric, 2),
    round(v_pagado::numeric, 2),
    round(((v_total * v_staff.tarifa) - v_pagado)::numeric, 2);
end;
$$;

revoke all on function public.mi_resumen_punto() from public, anon;
grant execute on function public.mi_resumen_punto() to authenticated;

-- 10) Resumen de comisiones por punto para el administrador (/admin -> Puntos).
create or replace function public.resumen_puntos()
returns table (
  punto text,
  tarifa numeric,
  por_entregar bigint,
  entregados bigint,
  ganado numeric,
  pagado numeric,
  saldo numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'No autorizado';
  end if;

  return query
  with pts as (
    select unnest(array['san-nicolas', 'tepeaca', 'tecamachalco']) as p_id
  ),
  tarifas as (
    select ps.punto, max(ps.tarifa) as tarifa
      from public.pickup_staff ps
     where ps.activo = true
     group by ps.punto
  ),
  ord as (
    select
      coalesce(o.customer->>'punto', '') as punto,
      count(*) filter (where o.delivery_status in ('pendiente', 'preparando', 'en_camino', 'en_punto')) as por_entregar,
      count(*) filter (where o.delivery_status = 'entregado') as entregados
    from public.orders o
    where o.status = 'paid'
    group by coalesce(o.customer->>'punto', '')
  ),
  pay as (
    select pp.punto, coalesce(sum(pp.monto), 0) as pagado
      from public.pickup_payouts pp
     group by pp.punto
  )
  select
    pts.p_id as punto,
    coalesce(t.tarifa, case when pts.p_id = 'san-nicolas' then 0 else 10 end)::numeric as tarifa,
    coalesce(ord.por_entregar, 0)::bigint as por_entregar,
    coalesce(ord.entregados, 0)::bigint as entregados,
    round((coalesce(ord.entregados, 0) * coalesce(t.tarifa, case when pts.p_id = 'san-nicolas' then 0 else 10 end))::numeric, 2) as ganado,
    round(coalesce(pay.pagado, 0)::numeric, 2) as pagado,
    round(((coalesce(ord.entregados, 0) * coalesce(t.tarifa, case when pts.p_id = 'san-nicolas' then 0 else 10 end)) - coalesce(pay.pagado, 0))::numeric, 2) as saldo
  from pts
  left join tarifas t on t.punto = pts.p_id
  left join ord on ord.punto = pts.p_id
  left join pay on pay.punto = pts.p_id
  order by pts.p_id;
end;
$$;

revoke all on function public.resumen_puntos() from public, anon;
grant execute on function public.resumen_puntos() to authenticated;
