-- Las funciones del servidor usan el rol service_role. En proyectos nuevos de
-- Supabase las tablas creadas por SQL no le dan permisos automáticamente
-- (error 42501). anon y authenticated NO reciben acceso: los pedidos son privados.
grant usage on schema public to service_role;
grant select, insert, update on table public.orders to service_role;
