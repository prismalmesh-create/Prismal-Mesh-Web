-- 0007: Registro cerrado.
-- Nadie puede crearse una cuenta por su cuenta (ni con la API pública de registro).
-- Solo se crean cuentas que el administrador autorizó: la función "crear-aliado"
-- anota el correo en "altas_permitidas" justo antes de crear al usuario, y este
-- trigger borra la autorización al usarla. Cualquier otro registro se rechaza.

create table if not exists public.altas_permitidas (
  email  text primary key,
  creado timestamptz not null default now()
);

alter table public.altas_permitidas enable row level security;
-- Sin políticas: ni anon ni authenticated pueden leerla ni escribirla.
revoke all on public.altas_permitidas from anon, authenticated;

create or replace function public.solo_altas_permitidas()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.altas_permitidas
   where email = lower(coalesce(new.email, ''))
     and creado > now() - interval '10 minutes';
  if not found then
    raise exception 'Registro cerrado: solo el administrador puede crear cuentas.';
  end if;
  return new;
end;
$$;

revoke execute on function public.solo_altas_permitidas() from public, anon, authenticated;
grant execute on function public.solo_altas_permitidas() to supabase_auth_admin;

drop trigger if exists solo_altas_permitidas on auth.users;
create trigger solo_altas_permitidas
  before insert on auth.users
  for each row execute function public.solo_altas_permitidas();
