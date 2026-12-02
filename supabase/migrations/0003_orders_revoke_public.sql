-- Los pedidos contienen datos personales: solo service_role (las funciones del
-- servidor) puede tocar esta tabla. Se quitan los permisos por defecto de anon y authenticated.
revoke all on table public.orders from anon, authenticated;
