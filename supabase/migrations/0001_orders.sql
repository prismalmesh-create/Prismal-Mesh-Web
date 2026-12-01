-- Pedidos de la tienda. Solo las funciones del servidor (service role) pueden leer o escribir.
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  status text not null default 'pending',   -- pending | paid | failed | refunded | review
  total numeric(10,2) not null,             -- pesos MXN
  items jsonb not null,                     -- [{id, name, qty, price}]
  customer jsonb not null,                  -- datos de contacto y envío
  mp_payment_id text,
  mp_status text
);

-- Sin políticas: la clave pública (anon) no puede ver los pedidos.
alter table public.orders enable row level security;
