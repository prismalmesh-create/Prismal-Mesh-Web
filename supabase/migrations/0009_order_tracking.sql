-- 0009: Seguimiento público seguro de pedidos para clientes ("Mis compras" /pedidos/).
-- Expone únicamente el estado de pago, estado de preparación/recogida, punto, total y artículos
-- exigiendo folio + teléfono de 10 dígitos. Nunca expone correo, teléfono, dirección ni datos de aliados.

create index if not exists orders_phone_idx on public.orders ((customer->>'phone'));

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
  items jsonb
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
         ) as items
    from public.orders o
   where o.id::text like v_folio || '%'
     and regexp_replace(coalesce(o.customer->>'phone', ''), '\D', '', 'g') in (v_phone, '52' || v_phone, '521' || v_phone)
   order by o.created_at desc
   limit 1;
end;
$$;

revoke all on function public.consultar_pedido(text, text) from public;
grant execute on function public.consultar_pedido(text, text) to anon, authenticated, service_role;
