-- 0009: Soporte para Openpay México (tabla de códigos de verificación de webhook y alias genérico procesar_pago).
-- Idempotente y 100% compatible con las columnas existentes de public.orders.

-- Guarda el código de verificación que envía Openpay al dar de alta el webhook (type = "verification").
-- Solo service_role inserta y solo administradores (is_admin) pueden leerlo.
create table if not exists public.openpay_webhook_verifications (
  id uuid primary key default gen_random_uuid(),
  verification_code text not null,
  event_date text,
  received_at timestamptz not null default now()
);
alter table public.openpay_webhook_verifications enable row level security;
revoke all on table public.openpay_webhook_verifications from anon, authenticated;
grant select on table public.openpay_webhook_verifications to authenticated;
grant select, insert on table public.openpay_webhook_verifications to service_role;

drop policy if exists "openpay_verifications_admin_read" on public.openpay_webhook_verifications;
create policy "openpay_verifications_admin_read" on public.openpay_webhook_verifications
  for select to authenticated
  using ((select public.is_admin()));

-- Alias genérico de procesar_pago_mp para cualquier pasarela (Openpay).
create or replace function public.procesar_pago(
  p_order_id uuid,
  p_payment_id text,
  p_provider_status text,
  p_new_status text,
  p_amount numeric,
  p_currency text
)
returns text
language sql
security definer
set search_path = ''
as $$
  select public.procesar_pago_mp(p_order_id, p_payment_id, p_provider_status, p_new_status, p_amount, p_currency);
$$;
revoke all on function public.procesar_pago(uuid, text, text, text, numeric, text) from public, anon, authenticated;
grant execute on function public.procesar_pago(uuid, text, text, text, numeric, text) to service_role;
