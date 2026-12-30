// Supabase Edge Function (Deno): el administrador da de alta a un aliado.
// Crea su usuario (correo + contraseña temporal) y su registro en "suppliers".
// Solo la puede usar un administrador (tabla admins). Devuelve la contraseña temporal
// para que Manuel se la pase al aliado; el aliado la cambia al entrar.
//
// Despliegue: supabase functions deploy crear-aliado --project-ref crmytelmpleisfdfrxzu

import { createClient } from "npm:@supabase/supabase-js@2";

const SB_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SB_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const SITE_URL = (Deno.env.get("SITE_URL") ?? "").replace(/\/$/, "");

const VALID_PUNTOS = new Set(["san-nicolas", "tepeaca", "tecamachalco"]);

function allowedOrigin(req: Request, siteOrigin: string): string {
  const reqOrigin = req.headers.get("Origin") ?? "";
  if (reqOrigin === siteOrigin || reqOrigin === "https://localhost") {
    return reqOrigin;
  }
  return siteOrigin;
}

const cors = (origin: string) => ({
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey, x-client-info",
  "Vary": "Origin",
});

// Generación sin sesgo de módulo (rejection sampling).
function tempPassword(length = 12): string {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const maxByte = Math.floor(256 / abc.length) * abc.length;
  const out: string[] = [];
  const buf = new Uint8Array(24);
  while (out.length < length) {
    crypto.getRandomValues(buf);
    for (const b of buf) {
      if (b < maxByte) {
        out.push(abc[b % abc.length]);
        if (out.length === length) break;
      }
    }
  }
  return `Pm-${out.join("")}`;
}

Deno.serve(async (req) => {
  if (!SB_URL || !SB_KEY || !SITE_URL) {
    return new Response(JSON.stringify({ error: "Configuración incompleta" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
  const siteOrigin = new URL(SITE_URL).origin;
  const origin = allowedOrigin(req, siteOrigin);
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json" } });

  if (req.method === "OPTIONS") return new Response(null, { headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);

  const admin = createClient(SB_URL, SB_KEY, { auth: { persistSession: false } });

  // ¿Quién llama? Debe ser un administrador.
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Inicia sesión de nuevo." }, 401);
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
  const rawPunto = typeof body?.punto === "string" ? body.punto.trim() : "";
  const punto = rawPunto ? rawPunto.slice(0, 40) : null;

  // Evitar que "" o null se conviertan silenciosamente en 0% de comisión.
  const rawComision = body?.comision;
  const comision =
    typeof rawComision === "number"
      ? rawComision
      : typeof rawComision === "string" && rawComision.trim() !== ""
        ? Number(rawComision)
        : NaN;

  if (!nombre) return json({ error: "Escribe el nombre del negocio." }, 400);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "Escribe un correo válido." }, 400);
  if (punto && !VALID_PUNTOS.has(punto)) return json({ error: "Punto de recogida no válido." }, 400);
  if (!Number.isFinite(comision) || comision < 0 || comision > 100) {
    return json({ error: "La comisión debe estar entre 0 y 100." }, 400);
  }

  // El registro público está cerrado (migración 0007): se autoriza este correo
  // justo antes de crear la cuenta; el trigger borra la autorización al usarla.
  const { error: e0 } = await admin
    .from("altas_permitidas")
    .upsert({ email, creado: new Date().toISOString() });
  if (e0) {
    console.error("crear-aliado: error autorizando alta", e0);
    return json({ error: "No se pudo autorizar la cuenta. Inténtalo de nuevo." }, 500);
  }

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
    console.error("crear-aliado: error creando supplier, revirtiendo usuario", e2);
    const { error: delErr } = await admin.auth.admin.deleteUser(created.user.id);
    if (delErr) console.error("crear-aliado: no se pudo revertir usuario huérfano", created.user.id, delErr);
    return json({ error: "No se pudo registrar al aliado." }, 500);
  }

  return json({ id: sup.id, email, password });
});
