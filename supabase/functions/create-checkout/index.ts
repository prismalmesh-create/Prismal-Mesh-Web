// Supabase Edge Function (Deno): guarda el pedido y crea una preferencia de
// Mercado Pago (Checkout Pro). Devuelve la URL a la que se envía al cliente.
//
// El navegador solo manda ids, cantidades y datos de envío. Los precios se
// toman de este archivo, así nadie puede cambiarlos desde el navegador.
//
// Secretos (se guardan con `supabase secrets set`, nunca en el repositorio):
//   MP_ACCESS_TOKEN  Access Token de Mercado Pago (de pruebas o de producción)
//   SITE_URL         URL pública del sitio, sin barra final
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY ya existen dentro de las funciones.

const MP_TOKEN = Deno.env.get("MP_ACCESS_TOKEN") ?? "";
const SITE_URL = (Deno.env.get("SITE_URL") ?? "").replace(/\/$/, "");
const SB_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SB_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

// Precios en PESOS. Deben coincidir con src/lib/products.ts.
const CATALOG: Record<string, { name: string; price: number }> = {
  "tec-audifonos": { name: "Audífonos inalámbricos", price: 599 },
  "tec-cargador": { name: "Cargador rápido USB-C", price: 349 },
  "bel-serum": { name: "Sérum facial", price: 429 },
  "bel-fragancia": { name: "Fragancia de autor", price: 799 },
  "vida-vela": { name: "Vela aromática", price: 249 },
  "vida-organizador": { name: "Organizador de escritorio", price: 389 },
  "prueba": { name: "Producto de prueba", price: 10 }, // QUITAR antes del lanzamiento
};

// Zona de entrega. Debe coincidir con MUNICIPIOS_ZONA en src/lib/zona.ts.
const ESTADO = "Puebla";
const ZONA = ["Tepeaca", "Tecamachalco", "Acatzingo"];
const norm = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const enZona = (state: string, city: string) =>
  norm(state) === norm(ESTADO) && ZONA.some((m) => norm(m) === norm(city));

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

function cleanCustomer(raw: any) {
  const s = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const c = {
    name: s(raw?.name, 100),
    email: s(raw?.email, 120),
    phone: s(raw?.phone, 20).replace(/\D/g, ""),
    street: s(raw?.street, 150),
    neighborhood: s(raw?.neighborhood, 100),
    zip: s(raw?.zip, 5),
    city: s(raw?.city, 100),
    state: s(raw?.state, 60),
    notes: s(raw?.notes, 300),
  };
  const ok =
    c.name && c.street && c.neighborhood && c.city && c.state &&
    /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email) &&
    /^\d{10}$/.test(c.phone) &&
    /^\d{5}$/.test(c.zip);
  return ok ? c : null;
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

Deno.serve(async (req) => {
  if (!MP_TOKEN || !SITE_URL || !SB_URL || !SB_KEY) {
    return json({ error: "Configuración incompleta" }, 500, "*");
  }
  const origin = new URL(SITE_URL).origin;

  if (req.method === "OPTIONS") return new Response(null, { headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405, origin);

  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Solicitud inválida" }, 400, origin);
  }

  const items = body?.items;
  if (!Array.isArray(items) || items.length === 0 || items.length > 20) {
    return json({ error: "Carrito inválido" }, 400, origin);
  }
  const customer = cleanCustomer(body?.customer);
  if (!customer) return json({ error: "Revisa tus datos de contacto y envío" }, 400, origin);
  if (!enZona(customer.state, customer.city)) {
    return json({ error: `Por ahora solo entregamos en ${ZONA.join(", ")}, ${ESTADO}.` }, 400, origin);
  }

  const lines: { id: string; name: string; qty: number; price: number }[] = [];
  for (const { id, qty } of items) {
    const product = CATALOG[id];
    if (!product || !Number.isInteger(qty) || qty < 1 || qty > 10) {
      return json({ error: "Producto o cantidad inválidos" }, 400, origin);
    }
    lines.push({ id, name: product.name, qty, price: product.price });
  }
  const total = lines.reduce((n, l) => n + l.qty * l.price, 0);

  // 1) Guardar el pedido
  const orderRes = await sb("orders", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ total, items: lines, customer }),
  });
  const orderRows = await orderRes.json();
  const orderId: string | undefined = orderRows?.[0]?.id;
  if (!orderRes.ok || !orderId) {
    console.error("No se pudo guardar el pedido", JSON.stringify(orderRows));
    return json({ error: "No se pudo crear el pedido" }, 502, origin);
  }

  // 2) Crear la preferencia de pago en Mercado Pago
  const prefRes = await fetch("https://api.mercadopago.com/checkout/preferences", {
    method: "POST",
    headers: { Authorization: `Bearer ${MP_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      items: lines.map((l) => ({
        id: l.id,
        title: l.name,
        quantity: l.qty,
        unit_price: l.price,
        currency_id: "MXN",
      })),
      payer: { name: customer.name, email: customer.email, phone: { number: customer.phone } },
      back_urls: {
        success: `${SITE_URL}/gracias/`,
        pending: `${SITE_URL}/pendiente/`,
        failure: `${SITE_URL}/cancelado/`,
      },
      auto_return: "approved",
      external_reference: orderId,
      notification_url: `${SB_URL}/functions/v1/mp-webhook`,
    }),
  });

  const pref = await prefRes.json();
  if (!prefRes.ok || !pref.init_point) {
    console.error("Error de Mercado Pago:", JSON.stringify(pref));
    await sb(`orders?id=eq.${orderId}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "failed", updated_at: new Date().toISOString() }),
    });
    return json({ error: "No se pudo crear el pago" }, 502, origin);
  }
  return json({ url: pref.init_point }, 200, origin);
});
