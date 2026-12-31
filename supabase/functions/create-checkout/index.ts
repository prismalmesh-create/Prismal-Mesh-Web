// Supabase Edge Function (Deno): guarda el pedido y crea una preferencia de
// Mercado Pago (Checkout Pro). Devuelve la URL a la que se envía al cliente.
//
// El navegador solo manda ids, cantidades, datos de contacto y el punto de recogida. Precio, nombre,
// stock y comisión del aliado se leen de Supabase, así nadie puede alterarlos desde el navegador.
//
// Secretos (se guardan con `supabase secrets set`, nunca en el repositorio):
//   MP_ACCESS_TOKEN       Access Token de Mercado Pago (de pruebas o de producción)
//   SITE_URL              URL pública del sitio, sin barra final (ej. https://prismalmesh.com)
//   TURNSTILE_SECRET_KEY  (Opcional) Clave secreta de Cloudflare Turnstile anti-bots
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY ya existen dentro de las funciones.

const MP_TOKEN = Deno.env.get("MP_ACCESS_TOKEN") ?? "";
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
const PREFERENCE_TTL_MS = 48 * 60 * 60 * 1000; // 48 h (compatible con pagos en efectivo OXXO)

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
  // Aceptar autofill con prefijo internacional +52 o 521 (12/13 dígitos).
  if (digits.length === 12 && digits.startsWith("52")) return digits.slice(2);
  if (digits.length === 13 && digits.startsWith("521")) return digits.slice(3);
  return digits;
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
    "unknown"
  );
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
    if (!res.ok) return true; // No bloquear compras si aún no se aplicó la migración 0008.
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
        ...(ip !== "unknown" ? { remoteip: ip } : {}),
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

  if (req.method === "OPTIONS") return new Response(null, { headers: cors(origin) });
  if (!MP_TOKEN || !SITE_URL || !SB_URL || !SB_KEY) {
    console.error("create-checkout: faltan secretos de configuración (MP_ACCESS_TOKEN, SITE_URL, SUPABASE_*)");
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
    ip === "unknown" ? Promise.resolve(true) : checkLimit(`ip:${ip}`, 12, 600),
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

  // Consultar estado activo y comisión de aliados involucrados (para ocultar inactivos y congelar comisión).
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

  // supplier_id + supplier_commission: congelados en la línea del pedido para contabilidad inmutable.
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
  // El envío no se guarda en "items" (el descuento de stock solo espera productos);
  // el total del pedido sí lo incluye, y coincide con lo que cobra Mercado Pago.
  let envio = punto.cobra && subtotal < FREE_SHIPPING_FROM ? SHIPPING_FEE : 0;

  // Cupón opcional: siempre validado en servidor vía RPC validar_cupon.
  const rawCoupon = typeof body?.couponCode === "string" ? body.couponCode.trim().toUpperCase() : "";
  let couponCode: string | null = null;
  let discount = 0;
  let merchandiseDiscount = 0;
  if (rawCoupon) {
    const cRes = await sb("rpc/validar_cupon", {
      method: "POST",
      body: JSON.stringify({ p_code: rawCoupon, p_subtotal: subtotal, p_envio: envio }),
    });
    const cRows = await safeJson(cRes);
    const cRow = Array.isArray(cRows) ? cRows[0] : null;
    if (!cRes.ok || !cRow) {
      console.error("No se pudo validar el cupón", cRes.status, JSON.stringify(cRows));
      return json({ error: "No pudimos validar tu cupón. Inténtalo de nuevo." }, 502, origin);
    }
    if (!cRow.valid) {
      return json({ error: String(cRow.message || "Cupón inválido.") }, 400, origin);
    }
    couponCode = String(cRow.code);
    discount = Math.round(Number(cRow.discount) * 100) / 100;
    if (cRow.type === "free_shipping") {
      envio = Math.max(0, Math.round((envio - discount) * 100) / 100);
    } else {
      merchandiseDiscount = discount;
    }
  }

  const merchandiseTotal = Math.round((subtotal - merchandiseDiscount) * 100) / 100;
  const total = Math.round((merchandiseTotal + envio) * 100) / 100;
  if (!(merchandiseTotal >= 1) || !(total >= 1)) {
    return json({ error: "El total del pedido no es válido." }, 400, origin);
  }

  // 1) Guardar el pedido
  const orderRes = await sb("orders", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      total,
      items: lines,
      customer,
      ...(couponCode ? { coupon_code: couponCode, discount } : {}),
    }),
  });
  const orderRows = await safeJson(orderRes);
  const orderId: string | undefined = orderRows?.[0]?.id;
  if (!orderRes.ok || !orderId) {
    console.error("No se pudo guardar el pedido", orderRes.status, JSON.stringify(orderRows));
    return json({ error: "No se pudo crear el pedido" }, 502, origin);
  }

  // 2) Crear la preferencia de pago en Mercado Pago (con vigencia de 48h).
  // Mercado Pago no permite unit_price negativos: si hay descuento sobre mercancía, consolidamos
  // el monto neto en una línea exacta al centavo para que transaction_amount coincida con orders.total.
  const now = new Date();
  const expiresAt = new Date(now.getTime() + PREFERENCE_TTL_MS);

  const mpItems =
    merchandiseDiscount > 0
      ? [
          {
            id: "pedido",
            title:
              lines.length === 1 && lines[0].qty === 1
                ? `${lines[0].name} (Cupón ${couponCode})`.slice(0, 250)
                : `Pedido Prismal Mesh (Cupón ${couponCode})`,
            description: lines.map((l) => `${l.qty}x ${l.name}`).join(", ").slice(0, 250),
            quantity: 1,
            unit_price: merchandiseTotal,
            currency_id: "MXN",
          },
          ...(envio > 0
            ? [{ id: "envio", title: "Envío al punto de recogida", quantity: 1, unit_price: envio, currency_id: "MXN" }]
            : []),
        ]
      : [
          ...lines.map((l) => ({
            id: l.id,
            title: l.name,
            quantity: l.qty,
            unit_price: l.price,
            currency_id: "MXN",
          })),
          ...(envio > 0
            ? [{ id: "envio", title: "Envío al punto de recogida", quantity: 1, unit_price: envio, currency_id: "MXN" }]
            : []),
        ];

  let prefRes: Response;
  try {
    prefRes = await fetch("https://api.mercadopago.com/checkout/preferences", {
      method: "POST",
      headers: { Authorization: `Bearer ${MP_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        items: mpItems,
        payment_methods: {
          excluded_payment_types: [
            { id: "ticket" },
            { id: "bank_transfer" },
            { id: "atm" },
          ],
        },
        payer: { name: customer.name, email: customer.email, phone: { number: customer.phone } },
        back_urls: {
          success: `${SITE_URL}/gracias/`,
          pending: `${SITE_URL}/pendiente/`,
          failure: `${SITE_URL}/cancelado/`,
        },
        auto_return: "approved",
        expires: true,
        expiration_date_from: now.toISOString(),
        expiration_date_to: expiresAt.toISOString(),
        external_reference: orderId,
        notification_url: `${SB_URL}/functions/v1/mp-webhook?source_news=webhooks`,
      }),
    });
  } catch (err) {
    console.error("Error de red hacia Mercado Pago:", err);
    await sb(`orders?id=eq.${orderId}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "failed", updated_at: new Date().toISOString() }),
    });
    return json({ error: "No se pudo conectar con Mercado Pago" }, 502, origin);
  }

  const pref = await safeJson(prefRes);
  if (!prefRes.ok || !pref?.init_point) {
    console.error("Error de Mercado Pago:", prefRes.status, JSON.stringify(pref));
    await sb(`orders?id=eq.${orderId}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "failed", updated_at: new Date().toISOString() }),
    });
    return json({ error: "No se pudo crear el pago" }, 502, origin);
  }
  return json({ url: pref.init_point, orderId }, 200, origin);
});
