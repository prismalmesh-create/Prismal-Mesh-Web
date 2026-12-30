// Supabase Edge Function (Deno): guarda el pedido y genera un Botón de pago en
// Openpay México (POST /v1/{MERCHANT_ID}/checkouts). Devuelve checkout_link al cliente.
//
// El navegador solo manda ids, cantidades, datos de contacto y el punto de recogida.
// Precio, nombre, stock y comisión del aliado se leen de Supabase, así nadie puede alterarlos.
//
// Secretos (se guardan con `supabase secrets set`, nunca en el repositorio):
//   OPENPAY_MERCHANT_ID   ID de comercio en Openpay (Dashboard -> Credenciales de API)
//   OPENPAY_PRIVATE_KEY   Llave privada de Openpay (sk_...)
//   OPENPAY_SANDBOX       "true" para sandbox-api.openpay.mx; "false" o vacío para producción
//   SITE_URL              URL pública del sitio, sin barra final (ej. https://prismalmesh.com)
//   TURNSTILE_SECRET_KEY  (Opcional) Clave secreta de Cloudflare Turnstile anti-bots
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY ya existen dentro de las funciones.

const OPENPAY_MERCHANT_ID = (Deno.env.get("OPENPAY_MERCHANT_ID") ?? "").trim();
const OPENPAY_PRIVATE_KEY = (Deno.env.get("OPENPAY_PRIVATE_KEY") ?? "").trim();
const OPENPAY_SANDBOX = (Deno.env.get("OPENPAY_SANDBOX") ?? "").toLowerCase() === "true";
const OPENPAY_API = OPENPAY_SANDBOX ? "https://sandbox-api.openpay.mx" : "https://api.openpay.mx";

const SITE_URL = (Deno.env.get("SITE_URL") ?? "").replace(/\/$/, "");
const SB_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SB_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const TURNSTILE_SECRET = Deno.env.get("TURNSTILE_SECRET_KEY") ?? "";

// Puntos de recogida (ya no hay entrega a domicilio). Debe coincidir con PUNTOS en src/lib/puntos.ts:
// mismo id, activo y cobra. San Nicolás siempre es gratis; los negocios asociados cobran
// SHIPPING_FEE si la compra es menor a FREE_SHIPPING_FROM.
const PUNTOS: { id: string; activo: boolean; cobra: boolean }[] = [
  { id: "san-nicolas", activo: true, cobra: false },
  { id: "tepeaca", activo: false, cobra: true },
  { id: "tecamachalco", activo: false, cobra: true },
];
const SHIPPING_FEE = 30;
const FREE_SHIPPING_FROM = 199;
const MAX_QTY = 10;
const CHECKOUT_TTL_HOURS = 48; // 48 h (compatible con efectivo Paynet y SPEI)

function allowedOrigin(req: Request, siteOrigin: string): string {
  const reqOrigin = req.headers.get("Origin") ?? "";
  // Permitir la web oficial y el origen local HTTPS de la app Android (Capacitor).
  if (reqOrigin === siteOrigin || reqOrigin === "https://localhost") {
    return reqOrigin;
  }
  return siteOrigin;
}

const cors = (origin: string) => ({
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey",
  "Vary": "Origin",
});

const json = (body: unknown, status: number, origin: string) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(origin), "Content-Type": "application/json" },
  });

function normalizeMxPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("52")) return digits.slice(2);
  if (digits.length === 13 && digits.startsWith("521")) return digits.slice(3);
  return digits;
}

function splitName(full: string): { first: string; last: string } {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { first: parts[0] ?? "Cliente", last: "." };
  return { first: parts[0].slice(0, 100), last: parts.slice(1).join(" ").slice(0, 100) };
}

function cleanCustomer(raw: any) {
  const s = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const c = {
    delivery: "recoger" as const,
    punto: s(raw?.punto, 40),
    name: s(raw?.name, 100),
    email: s(raw?.email, 120).toLowerCase(),
    phone: normalizeMxPhone(s(raw?.phone, 24)),
  };
  const ok = c.name.length >= 2 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email) && /^\d{10}$/.test(c.phone);
  return ok ? c : null;
}

function clientIp(req: Request): string {
  return (
    req.headers.get("cf-connecting-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    "127.0.0.1"
  );
}

// Formato requerido por Openpay Botón de pago: "AAAA-MM-DD HH:MM" (hora de Ciudad de México).
function openpayExpiration(hoursFromNow: number): string {
  const dt = new Date(Date.now() + hoursFromNow * 3600 * 1000);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Mexico_City",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(dt);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  const hh = get("hour") === "24" ? "00" : get("hour");
  return `${get("year")}-${get("month")}-${get("day")} ${hh}:${get("minute")}`;
}

const sb = (path: string, init: RequestInit = {}) =>
  fetch(`${SB_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SB_KEY,
      Authorization: `Bearer ${SB_KEY}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });

async function safeJson(res: Response): Promise<any> {
  const txt = await res.text();
  if (!txt) return null;
  try {
    return JSON.parse(txt);
  } catch {
    return null;
  }
}

async function checkLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  try {
    const res = await sb("rpc/check_rate_limit", {
      method: "POST",
      body: JSON.stringify({ p_key: key, p_limit: limit, p_window_seconds: windowSeconds }),
    });
    if (!res.ok) return true;
    const allowed = await safeJson(res);
    return allowed !== false;
  } catch {
    return true;
  }
}

async function verifyTurnstile(token: string, ip: string): Promise<boolean> {
  if (!TURNSTILE_SECRET) return true;
  if (!token) return false;
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        secret: TURNSTILE_SECRET,
        response: token,
        ...(ip !== "127.0.0.1" ? { remoteip: ip } : {}),
      }),
    });
    const data = await safeJson(res);
    return data?.success === true;
  } catch {
    return false;
  }
}

Deno.serve(async (req) => {
  const siteOrigin = SITE_URL ? new URL(SITE_URL).origin : "";
  const origin = siteOrigin ? allowedOrigin(req, siteOrigin) : "*";

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: cors(origin) });
  }
  if (!OPENPAY_MERCHANT_ID || !OPENPAY_PRIVATE_KEY || !SITE_URL || !SB_URL || !SB_KEY) {
    console.error("create-checkout: faltan secretos de Openpay o Supabase");
    return json({ error: "Los pagos aún no están configurados. Inténtalo más tarde." }, 500, origin);
  }
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405, origin);

  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Solicitud inválida" }, 400, origin);
  }

  const ip = clientIp(req);
  if (TURNSTILE_SECRET) {
    const token = typeof body?.turnstileToken === "string" ? body.turnstileToken : "";
    const ok = await verifyTurnstile(token, ip);
    if (!ok) return json({ error: "No pudimos validar tu solicitud. Recarga la página e inténtalo de nuevo." }, 403, origin);
  }

  const items = body?.items;
  if (!Array.isArray(items) || items.length === 0 || items.length > 20) {
    return json({ error: "Carrito inválido" }, 400, origin);
  }
  const customer = cleanCustomer(body?.customer);
  if (!customer) return json({ error: "Revisa tu nombre, correo y teléfono (10 dígitos)" }, 400, origin);
  const punto = PUNTOS.find((p) => p.id === customer.punto && p.activo);
  if (!punto) return json({ error: "Elige un punto de recogida." }, 400, origin);

  // Rate limiting por IP (12/10min) y por teléfono (6/10min) para frenar spam de pedidos.
  const [ipOk, phoneOk] = await Promise.all([
    ip === "127.0.0.1" ? Promise.resolve(true) : checkLimit(`ip:${ip}`, 12, 600),
    checkLimit(`phone:${customer.phone}`, 6, 600),
  ]);
  if (!ipOk || !phoneOk) {
    return json({ error: "Demasiados intentos en poco tiempo. Espera unos minutos e inténtalo de nuevo." }, 429, origin);
  }

  // Cantidad pedida por producto (si un id viene repetido, se suman y se valida el tope agregado).
  const wanted = new Map<string, number>();
  for (const it of items) {
    const id = it?.id;
    const qty = it?.qty;
    if (
      typeof id !== "string" || !/^[a-z0-9][a-z0-9-]*$/.test(id) ||
      !Number.isInteger(qty) || qty < 1 || qty > MAX_QTY
    ) {
      return json({ error: "Producto o cantidad inválidos" }, 400, origin);
    }
    const nextQty = (wanted.get(id) ?? 0) + qty;
    if (nextQty > MAX_QTY) {
      return json({ error: `Máximo ${MAX_QTY} piezas por producto.` }, 400, origin);
    }
    wanted.set(id, nextQty);
  }

  // Precio, nombre, stock y aliado salen de la base de datos (solo productos activos).
  const prodRes = await sb(
    `products?id=in.(${[...wanted.keys()].join(",")})&active=eq.true&select=id,name,price,stock,supplier_id`,
  );
  const prodRows = await safeJson(prodRes);
  if (!prodRes.ok || !Array.isArray(prodRows)) {
    console.error("No se pudo leer el catálogo", prodRes.status, JSON.stringify(prodRows));
    return json({ error: "No se pudo consultar el catálogo" }, 502, origin);
  }
  const catalog = new Map<string, { id: string; name: string; price: number | string; stock: number; supplier_id: string | null }>(
    prodRows.map((p: any) => [p.id, p]),
  );

  const supplierIds = [...new Set(prodRows.map((p: any) => p.supplier_id).filter((s: unknown): s is string => typeof s === "string" && s.length > 0))];
  const suppliersMap = new Map<string, { id: string; activo: boolean; comision: number }>();
  if (supplierIds.length > 0) {
    const supRes = await sb(`suppliers?id=in.(${supplierIds.join(",")})&select=id,activo,comision`);
    const supRows = await safeJson(supRes);
    if (!supRes.ok || !Array.isArray(supRows)) {
      console.error("No se pudo leer aliados", supRes.status, JSON.stringify(supRows));
      return json({ error: "No se pudo consultar la disponibilidad" }, 502, origin);
    }
    for (const s of supRows) {
      suppliersMap.set(s.id, { id: s.id, activo: Boolean(s.activo), comision: Number(s.comision) });
    }
  }

  const lines: {
    id: string;
    name: string;
    qty: number;
    price: number;
    supplier_id: string | null;
    supplier_commission?: number;
  }[] = [];

  for (const [id, qty] of wanted) {
    const product = catalog.get(id);
    if (!product) {
      return json({ error: "Uno de los productos ya no está disponible. Actualiza la página." }, 400, origin);
    }
    let supplierCommission: number | undefined;
    if (product.supplier_id) {
      const sup = suppliersMap.get(product.supplier_id);
      if (!sup || !sup.activo) {
        return json({ error: `"${product.name}" ya no está disponible. Actualiza la página.` }, 400, origin);
      }
      supplierCommission = sup.comision;
    }
    const price = Math.round(Number(product.price) * 100) / 100;
    if (!Number.isFinite(price) || price <= 0) {
      return json({ error: `"${product.name}" no tiene un precio válido.` }, 400, origin);
    }
    if (qty > product.stock) {
      return json(
        {
          error: product.stock > 0
            ? `De "${product.name}" solo quedan ${product.stock} piezas.`
            : `"${product.name}" está agotado.`,
        },
        400,
        origin,
      );
    }
    lines.push({
      id,
      name: product.name,
      qty,
      price,
      supplier_id: product.supplier_id ?? null,
      ...(supplierCommission !== undefined ? { supplier_commission: supplierCommission } : {}),
    });
  }

  const subtotal = Math.round(lines.reduce((n, l) => n + l.qty * l.price, 0) * 100) / 100;
  const envio = punto.cobra && subtotal < FREE_SHIPPING_FROM ? SHIPPING_FEE : 0;
  const total = Math.round((subtotal + envio) * 100) / 100;
  if (!(total > 0)) {
    return json({ error: "El total del pedido no es válido." }, 400, origin);
  }

  // 1) Guardar el pedido en Supabase
  const orderRes = await sb("orders", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ total, items: lines, customer }),
  });
  const orderRows = await safeJson(orderRes);
  const orderId: string | undefined = orderRows?.[0]?.id;
  if (!orderRes.ok || !orderId) {
    console.error("No se pudo guardar el pedido", orderRes.status, JSON.stringify(orderRows));
    return json({ error: "No se pudo crear el pedido" }, 502, origin);
  }

  // 2) Crear Botón de pago en Openpay México (tarjeta + 3DS + efectivo Paynet + SPEI)
  const folio = orderId.slice(0, 6).toUpperCase();
  const resumen = lines.map((l) => `${l.qty}x ${l.name}`).join(", ");
  const description = `Pedido #${folio} · ${resumen}`.slice(0, 250);
  const { first, last } = splitName(customer.name);
  const basicAuth = btoa(`${OPENPAY_PRIVATE_KEY}:`);

  let opRes: Response;
  try {
    opRes = await fetch(`${OPENPAY_API}/v1/${encodeURIComponent(OPENPAY_MERCHANT_ID)}/checkouts`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${basicAuth}`,
        "Content-Type": "application/json",
        "X-Forwarded-For": ip,
      },
      body: JSON.stringify({
        amount: total.toFixed(2),
        currency: "MXN",
        description,
        order_id: orderId,
        send_email: "false",
        expiration_date: openpayExpiration(CHECKOUT_TTL_HOURS),
        customer: {
          name: first,
          last_name: last,
          phone_number: customer.phone,
          email: customer.email,
        },
        redirect_url: `${SITE_URL}/gracias/?external_reference=${encodeURIComponent(orderId)}`,
      }),
    });
  } catch (err) {
    console.error("Error de red hacia Openpay:", err);
    await sb(`orders?id=eq.${orderId}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "failed", updated_at: new Date().toISOString() }),
    });
    return json({ error: "No se pudo conectar con Openpay" }, 502, origin);
  }

  const checkout = await safeJson(opRes);
  if (!opRes.ok || !checkout?.checkout_link) {
    console.error("Error de Openpay:", opRes.status, JSON.stringify(checkout));
    await sb(`orders?id=eq.${orderId}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "failed", updated_at: new Date().toISOString() }),
    });
    return json({ error: "No se pudo iniciar el pago con Openpay" }, 502, origin);
  }

  return json({ url: checkout.checkout_link, orderId }, 200, origin);
});
