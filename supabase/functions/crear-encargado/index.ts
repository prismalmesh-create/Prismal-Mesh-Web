// Supabase Edge Function (Deno): el administrador da de alta a una encargada de mostrador (/punto/).
// Crea su usuario en Supabase Auth (correo + contraseña temporal) y su registro en "pickup_staff".
// Solo la puede usar un administrador (tabla admins). La encargada solo ve su propio punto sin precios.
//
// Despliegue: supabase functions deploy crear-encargado --project-ref crmytelmpleisfdfrxzu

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
  const siteOrigin = SITE_URL ? new URL(SITE_URL).origin : "";
  const origin = siteOrigin ? allowedOrigin(req, siteOrigin) : "*";
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json" } });

  if (req.method === "OPTIONS") return new Response(null, { headers: cors(origin) });
  if (!SB_URL || !SB_KEY || !SITE_URL) {
    return json({ error: "Configuración incompleta" }, 500);
  }
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);

  const admin = createClient(SB_URL, SB_KEY, { auth: { persistSession: false } });

  // Verificar que quien llama es administrador.
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Inicia sesión de nuevo." }, 401);
  const { data: who } = await admin.auth.getUser(token);
  if (!who?.user) return json({ error: "Inicia sesión de nuevo." }, 401);
  const { data: isAdmin } = await admin.from("admins").select("user_id").eq("user_id", who.user.id).maybeSingle();
  if (!isAdmin) return json({ error: "Solo el administrador puede crear cuentas de mostrador." }, 403);

  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Solicitud inválida" }, 400);
  }

  const nombre = typeof body?.nombre === "string" ? body.nombre.trim().slice(0, 80) : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const punto = typeof body?.punto === "string" ? body.punto.trim() : "";
  const rawTarifa = body?.tarifa;
  const tarifa =
    typeof rawTarifa === "number"
      ? rawTarifa
      : typeof rawTarifa === "string" && rawTarifa.trim() !== ""
        ? Number(rawTarifa)
        : 10;

  if (nombre.length < 2) return json({ error: "Escribe el nombre de la encargada o del negocio." }, 400);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "Escribe un correo válido." }, 400);
  if (!VALID_PUNTOS.has(punto)) return json({ error: "Elige un punto de recolección válido." }, 400);
  if (!Number.isFinite(tarifa) || tarifa < 0 || tarifa > 200) {
    return json({ error: "La cuota por paquete debe estar entre $0 y $200." }, 400);
  }

  const password = tempPassword();
  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (createErr || !created?.user) {
    const msg = createErr?.message ?? "";
    const dup = /already|registered|exists/i.test(msg);
    console.error("crear-encargado createUser:", createErr);
    return json(
      { error: dup ? "Ese correo ya tiene una cuenta registrada." : "No se pudo crear la cuenta. Inténtalo de nuevo." },
      dup ? 409 : 500,
    );
  }

  const { error: insErr } = await admin.from("pickup_staff").insert({
    user_id: created.user.id,
    nombre,
    punto,
    tarifa,
    activo: true,
  });
  if (insErr) {
    console.error("crear-encargado insert pickup_staff:", insErr);
    await admin.auth.admin.deleteUser(created.user.id);
    return json({ error: "No se pudo guardar la cuenta del punto." }, 500);
  }

  return json({
    ok: true,
    email,
    password,
    punto,
    tarifa,
    url: `${SITE_URL}/punto/`,
  });
});
