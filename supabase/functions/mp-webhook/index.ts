// Supabase Edge Function (Deno): recibe los avisos de Mercado Pago y actualiza
// el estado del pedido de forma atómica en Postgres (función SQL procesar_pago_mp).
//
// Seguridad:
//   1. Valida la firma HMAC-SHA256 `x-signature` de Mercado Pago (MP_WEBHOOK_SECRET).
//   2. Consulta el pago real a la API de Mercado Pago con MP_ACCESS_TOKEN.
//   3. Ejecuta `rpc/procesar_pago_mp` (bloqueo FOR UPDATE, máquina de estados estricta,
//      moneda MXN, monto exacto en centavos y descuento atómico de stock una sola vez).
//
// Secretos requeridos:
//   MP_ACCESS_TOKEN    Access Token de Mercado Pago
//   MP_WEBHOOK_SECRET  Clave secreta de Webhooks (Mercado Pago -> Tus integraciones -> Webhooks)
//
// Despliegue: supabase functions deploy mp-webhook --no-verify-jwt --project-ref crmytelmpleisfdfrxzu

const MP_TOKEN = Deno.env.get("MP_ACCESS_TOKEN") ?? "";
const MP_WEBHOOK_SECRET = Deno.env.get("MP_WEBHOOK_SECRET") ?? "";
const SB_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SB_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_SIGNATURE_AGE_MS = 30 * 60 * 1000; // 30 minutos de tolerancia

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

function mapStatus(mp: string): string {
  switch (mp) {
    case "approved":
      return "paid";
    case "pending":
    case "in_process":
    case "authorized":
      return "pending";
    case "rejected":
    case "cancelled":
      return "failed";
    case "refunded":
    case "charged_back":
      return "refunded";
    default:
      return "pending";
  }
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function verifySignature(req: Request, url: URL): Promise<boolean> {
  const xSignature = req.headers.get("x-signature") ?? "";
  if (!xSignature) return false;

  let ts = "";
  let v1 = "";
  for (const part of xSignature.split(",")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k === "ts") ts = v;
    else if (k === "v1") v1 = v.toLowerCase();
  }
  if (!ts || !/^[0-9a-f]{64}$/.test(v1)) return false;

  // Validar frescura del timestamp (Mercado Pago puede enviar segundos o milisegundos).
  const tsNum = Number(ts);
  if (!Number.isFinite(tsNum) || tsNum <= 0) return false;
  const tsMs = tsNum > 1e12 ? tsNum : tsNum * 1000;
  if (Math.abs(Date.now() - tsMs) > MAX_SIGNATURE_AGE_MS) return false;

  const dataIdQuery = url.searchParams.get("data.id") ?? "";
  const requestId = req.headers.get("x-request-id") ?? "";

  // Manifiesto oficial de Mercado Pago: omitir campos ausentes, data.id en minúsculas.
  const parts: string[] = [];
  if (dataIdQuery) parts.push(`id:${dataIdQuery.toLowerCase()}`);
  if (requestId) parts.push(`request-id:${requestId}`);
  parts.push(`ts:${ts}`);
  const manifest = `${parts.join(";")};`;

  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(MP_WEBHOOK_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, enc.encode(manifest));
  const computed = Array.from(new Uint8Array(sigBuf), (b) => b.toString(16).padStart(2, "0")).join("");
  return timingSafeEqualHex(computed, v1);
}

async function safeJson(res: Response): Promise<any> {
  const txt = await res.text();
  if (!txt) return null;
  try {
    return JSON.parse(txt);
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok");
  if (!MP_TOKEN || !MP_WEBHOOK_SECRET || !SB_URL || !SB_KEY) {
    console.error("mp-webhook: faltan secretos de configuración (MP_ACCESS_TOKEN, MP_WEBHOOK_SECRET, SUPABASE_*)");
    return new Response("config", { status: 500 });
  }

  const url = new URL(req.url);
  const sigOk = await verifySignature(req, url);
  if (!sigOk) {
    console.warn("mp-webhook: firma x-signature inválida o ausente");
    return new Response("unauthorized", { status: 401 });
  }

  let payload: any = {};
  try {
    payload = await req.json();
  } catch {
    /* algunos avisos vienen sin cuerpo */
  }

  const type = url.searchParams.get("type") ?? url.searchParams.get("topic") ?? payload?.type;
  const paymentId = String(url.searchParams.get("data.id") ?? url.searchParams.get("id") ?? payload?.data?.id ?? "");
  if (type !== "payment" || !/^\d+$/.test(paymentId)) return new Response("ignored");

  let payRes: Response;
  try {
    payRes = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
      headers: { Authorization: `Bearer ${MP_TOKEN}` },
    });
  } catch (err) {
    console.error("mp-webhook: error de red consultando Mercado Pago", paymentId, err);
    return new Response("payment lookup failed", { status: 502 });
  }

  if (payRes.status === 404) {
    // Pago inexistente (p. ej. prueba simulada de Mercado Pago): responder 200 para evitar reintentos infinitos.
    return new Response("payment not found");
  }
  if (!payRes.ok) {
    console.error("mp-webhook: Mercado Pago devolvió", payRes.status, paymentId);
    return new Response("payment lookup failed", { status: 502 });
  }

  const payment = await safeJson(payRes);
  if (!payment || typeof payment !== "object") {
    return new Response("invalid payment response", { status: 502 });
  }

  const orderId = String(payment.external_reference ?? "");
  if (!UUID.test(orderId)) return new Response("ignored");

  const newStatus = mapStatus(String(payment.status ?? ""));
  const amount = Number(payment.transaction_amount);
  const currency = String(payment.currency_id ?? "");

  const rpcRes = await sb("rpc/procesar_pago_mp", {
    method: "POST",
    body: JSON.stringify({
      p_order_id: orderId,
      p_payment_id: paymentId,
      p_mp_status: String(payment.status ?? ""),
      p_new_status: newStatus,
      p_amount: Number.isFinite(amount) ? amount : -1,
      p_currency: currency,
    }),
  });

  if (!rpcRes.ok) {
    // Devolver 500 para que Mercado Pago reintente ante un fallo temporal de Supabase.
    console.error("mp-webhook: error ejecutando procesar_pago_mp", orderId, rpcRes.status, await rpcRes.text());
    return new Response("db error", { status: 500 });
  }

  const outcome = await safeJson(rpcRes);
  if (typeof outcome === "string" && outcome.startsWith("review_")) {
    console.warn("mp-webhook: pedido enviado a revisión manual", { orderId, paymentId, outcome });
  }
  return new Response("ok");
});
