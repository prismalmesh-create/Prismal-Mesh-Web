// Supabase Edge Function (Deno): el administrador da de alta a un aliado.
// Crea su usuario (correo + contraseña temporal) y su registro en "suppliers".
// Solo la puede usar un administrador (tabla admins). Devuelve la contraseña temporal
// para que Manuel se la pase al aliado; el aliado la cambia al entrar.
//
// Despliegue: supabase functions deploy crear-aliado   (con verificación de JWT)

import { createClient } from "npm:@supabase/supabase-js@2";

const SB_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SB_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const SITE_URL = (Deno.env.get("SITE_URL") ?? "").replace(/\/$/, "");

const cors = (origin: string) => ({
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey, x-client-info",
  "Vary": "Origin",
});

function tempPassword() {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return "Pm-" + Array.from(bytes, (b) => abc[b % abc.length]).join("");
}

Deno.serve(async (req) => {
  const origin = SITE_URL ? new URL(SITE_URL).origin : "*";
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json" } });

  if (req.method === "OPTIONS") return new Response(null, { headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);

  const admin = createClient(SB_URL, SB_KEY, { auth: { persistSession: false } });

  // ¿Quién llama? Debe ser un administrador.
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: who } = await admin.auth.getUser(token);
  if (!who?.user) return json({ error: "Inicia sesión de nuevo." }, 401);
  const { data: isAdmin } = await admin.from("admins").select("user_id").eq("user_id", who.user.id).maybeSingle();
  if (!isAdmin) return json({ error: "Solo el administrador puede dar de alta aliados." }, 403);

  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Solicitud inválida" }, 400);
  }
  const nombre = typeof body?.nombre === "string" ? body.nombre.trim().slice(0, 80) : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const punto = typeof body?.punto === "string" && body.punto ? body.punto.slice(0, 40) : null;
  const comision = Number(body?.comision);
  if (!nombre) return json({ error: "Escribe el nombre del negocio." }, 400);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "Escribe un correo válido." }, 400);
  if (!Number.isFinite(comision) || comision < 0 || comision > 100) return json({ error: "La comisión debe estar entre 0 y 100." }, 400);

  // El registro público está cerrado (migración 0007): se autoriza este correo
  // justo antes de crear la cuenta; el trigger borra la autorización al usarla.
  const { error: e0 } = await admin
    .from("altas_permitidas")
    .upsert({ email, creado: new Date().toISOString() });
  if (e0) return json({ error: "No se pudo autorizar la cuenta. Inténtalo de nuevo." }, 500);

  const password = tempPassword();
  const { data: created, error: e1 } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (e1 || !created?.user) {
    await admin.from("altas_permitidas").delete().eq("email", email);
    const msg = String(e1?.message ?? "");
    return json({ error: /already|registered|exists/i.test(msg) ? "Ese correo ya tiene una cuenta." : "No se pudo crear el usuario." }, 400);
  }

  const { data: sup, error: e2 } = await admin
    .from("suppliers")
    .insert({ user_id: created.user.id, nombre, punto, comision })
    .select("id")
    .single();
  if (e2 || !sup) {
    await admin.auth.admin.deleteUser(created.user.id);
    return json({ error: "No se pudo registrar al aliado." }, 500);
  }

  return json({ id: sup.id, email, password });
});
