-- 0010: Precio tachado (% OFF) en productos y sistema de cupones validados en servidor.

-- 1) Precio anterior (tachado) en products: siempre opcional y estrictamente mayor al precio actual.
alter table public.products
  add column if not exists compare_at_price numeric;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'products_compare_at_price_check'
  ) then
    alter table public.products
      add constraint products_compare_at_price_check
      check (compare_at_price is null or (compare_at_price > price and compare_at_price <= 999999));
  end if;
end $$;

-- 2) Tabla de cupones: solo administrables por admins (nunca listables por el público).
create table if not exists public.coupons (
  code text primary key check (code ~ '^[A-Z0-9_-]{3,24}$'),
  type text not null check (type in ('percent', 'fixed', 'free_shipping')),
  value numeric not null default 0 check (
    (type = 'free_shipping' and value = 0)
    or (type = 'percent' and value > 0 and value <= 80)
    or (type = 'fixed' and value > 0 and value <= 10000)
  ),
  min_subtotal numeric not null default 0 check (min_subtotal >= 0),
  max_uses integer check (max_uses is null or max_uses > 0),
  uses integer not null default 0 check (uses >= 0),
  active boolean not null default true,
  expires_at timestamptz,
  description text not null default '',
  created_at timestamptz not null default now()
);

alter table public.coupons enable row level security;
revoke all on table public.coupons from anon;
grant select, insert, update, delete on table public.coupons to authenticated, service_role;

drop policy if exists "admins_manage_coupons" on public.coupons;
create policy "admins_manage_coupons"
  on public.coupons
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 3) Guardar cupón y descuento aplicado en orders.
alter table public.orders
  add column if not exists coupon_code text,
  add column if not exists discount numeric not null default 0;

-- 4) Función pública segura para validar UN cupón (no expone el catálogo de cupones).
create or replace function public.validar_cupon(
  p_code text,
  p_subtotal numeric,
  p_envio numeric default 0
)
returns table (
  valid boolean,
  code text,
  type text,
  value numeric,
  discount numeric,
  message text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_code text := upper(trim(coalesce(p_code, '')));
  v_sub numeric := greatest(coalesce(p_subtotal, 0), 0);
  v_env numeric := greatest(coalesce(p_envio, 0), 0);
  v_c public.coupons%rowtype;
  v_disc numeric := 0;
begin
  if v_code !~ '^[A-Z0-9_-]{3,24}$' then
    return query select false, v_code, null::text, 0::numeric, 0::numeric, 'Escribe un código de cupón válido.'::text;
    return;
  end if;

  select * into v_c from public.coupons c where c.code = v_code;
  if not found or not v_c.active then
    return query select false, v_code, null::text, 0::numeric, 0::numeric, 'Este cupón no existe o ya no está activo.'::text;
    return;
  end if;

  if v_c.expires_at is not null and v_c.expires_at <= now() then
    return query select false, v_c.code, v_c.type, v_c.value, 0::numeric, 'Este cupón ya venció.'::text;
    return;
  end if;

  if v_c.max_uses is not null and v_c.uses >= v_c.max_uses then
    return query select false, v_c.code, v_c.type, v_c.value, 0::numeric, 'Este cupón alcanzó su límite de usos.'::text;
    return;
  end if;

  if v_sub < v_c.min_subtotal then
    return query select false, v_c.code, v_c.type, v_c.value, 0::numeric,
      format('Compra mínima de $%s para usar este cupón.', trim(to_char(v_c.min_subtotal, 'FM999999990.00')))::text;
    return;
  end if;

  if v_c.type = 'free_shipping' then
    if v_env <= 0 then
      return query select false, v_c.code, v_c.type, v_c.value, 0::numeric, 'Tu recogida ya es gratis en este pedido.'::text;
      return;
    end if;
    v_disc := round(v_env::numeric, 2);
  elsif v_c.type = 'percent' then
    -- Mantener al menos $1 MXN de subtotal para Mercado Pago.
    v_disc := round(least(v_sub * v_c.value / 100.0, greatest(v_sub - 1, 0))::numeric, 2);
  elsif v_c.type = 'fixed' then
    v_disc := round(least(v_c.value, greatest(v_sub - 1, 0))::numeric, 2);
  end if;

  if v_disc <= 0 then
    return query select false, v_c.code, v_c.type, v_c.value, 0::numeric, 'Este cupón no aplica a este monto.'::text;
    return;
  end if;

  return query select true, v_c.code, v_c.type, v_c.value, v_disc,
    coalesce(nullif(v_c.description, ''), 'Cupón aplicado')::text;
end;
$$;

revoke all on function public.validar_cupon(text, numeric, numeric) from public;
grant execute on function public.validar_cupon(text, numeric, numeric) to anon, authenticated, service_role;

-- 5) Actualizar procesar_pago_mp para contabilizar el uso del cupón atómicamente al aprobarse el pago.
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

  if v_order.status = 'refunded' then
    return 'ignored_terminal';
  end if;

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

    if v_order.coupon_code is not null then
      update public.coupons
         set uses = uses + 1
       where code = v_order.coupon_code;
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
