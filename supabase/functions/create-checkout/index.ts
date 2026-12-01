// Supabase Edge Function (Deno): crea una sesión de Stripe Checkout.
// El navegador solo envía ids y cantidades. Los precios se toman de este
// archivo, así nadie puede cambiarlos desde el navegador.
//
// Variables (se guardan con `supabase secrets set`, nunca en el repositorio):
//   STRIPE_SECRET_KEY  clave secreta de Stripe (sk_test_... o sk_live_...)
//   SITE_URL           URL pública del sitio, sin barra final
//                      ej. https://prismalmesh-create.github.io/Prismal-Mesh-Web

const STRIPE_KEY = Deno.env.get("STRIPE_SECRET_KEY") ?? "";
const SITE_URL = (Deno.env.get("SITE_URL") ?? "").replace(/\/$/, "");

// Precios en CENTAVOS de peso. Deben coincidir con src/lib/products.ts.
const CATALOG: Record<string, { name: string; amount: number }> = {
  "tec-audifonos": { name: "Audífonos inalámbricos", amount: 59900 },
  "tec-cargador": { name: "Cargador rápido USB-C", amount: 34900 },
  "bel-serum": { name: "Sérum facial", amount: 42900 },
  "bel-fragancia": { name: "Fragancia de autor", amount: 79900 },
  "vida-vela": { name: "Vela aromática", amount: 24900 },
  "vida-organizador": { name: "Organizador de escritorio", amount: 38900 },
};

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

Deno.serve(async (req) => {
  if (!STRIPE_KEY || !SITE_URL) {
    return json({ error: "Configuración incompleta" }, 500, "*");
  }
  const origin = new URL(SITE_URL).origin;

  if (req.method === "OPTIONS") return new Response(null, { headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405, origin);

  let items: { id: string; qty: number }[];
  try {
    ({ items } = await req.json());
  } catch {
    return json({ error: "Solicitud inválida" }, 400, origin);
  }

  if (!Array.isArray(items) || items.length === 0 || items.length > 20) {
    return json({ error: "Carrito inválido" }, 400, origin);
  }

  const form = new URLSearchParams();
  form.set("mode", "payment");
  form.set("locale", "es");
  form.set("success_url", `${SITE_URL}/gracias/`);
  form.set("cancel_url", `${SITE_URL}/cancelado/`);
  form.set("shipping_address_collection[allowed_countries][0]", "MX");
  form.set("phone_number_collection[enabled]", "true");

  for (let i = 0; i < items.length; i++) {
    const { id, qty } = items[i];
    const product = CATALOG[id];
    if (!product || !Number.isInteger(qty) || qty < 1 || qty > 10) {
      return json({ error: "Producto o cantidad inválidos" }, 400, origin);
    }
    form.set(`line_items[${i}][quantity]`, String(qty));
    form.set(`line_items[${i}][price_data][currency]`, "mxn");
    form.set(`line_items[${i}][price_data][unit_amount]`, String(product.amount));
    form.set(`line_items[${i}][price_data][product_data][name]`, product.name);
  }

  // No fijamos payment_method_types: Stripe usa los métodos que actives
  // en el panel (tarjeta, OXXO, etc.).
  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${STRIPE_KEY}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: form,
  });

  const session = await res.json();
  if (!res.ok || !session.url) {
    console.error("Stripe error:", session?.error?.message);
    return json({ error: "No se pudo crear el pago" }, 502, origin);
  }
  return json({ url: session.url }, 200, origin);
});
