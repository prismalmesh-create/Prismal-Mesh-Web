// Supabase Edge Function (Deno): recibe los avisos (Webhooks) de Openpay México
// y actualiza el estado del pedido de forma atómica en Postgres (función SQL procesar_pago).
//
// Seguridad:
//   1. Valida autenticación HTTP Basic configurada en Openpay Dashboard -> Webhooks
//      (OPENPAY_WEBHOOK_USER y OPENPAY_WEBHOOK_PASS) en tiempo constante.
//   2. Ante `type: "verification"`, guarda el código en `public.openpay_webhook_verifications`
//      para que puedas verificar el webhook desde el Dashboard de Openpay y responde 200 OK.
//   3. Nunca confía a ciegas en el payload del webhook: consulta el cargo real a la API de
//      Openpay (GET /v1/{MERCHANT_ID}/charges/{id}) con OPENPAY_PRIVATE_KEY.
//   4. Ejecuta `rpc/procesar_pago` (bloqueo FOR UPDATE, máquina de estados monotónica,
//      validación MXN y monto exacto en centavos, y descuento atómico de stock una sola vez).
//
// Secretos requeridos:
//   OPENPAY_MERCHANT_ID   ID de comercio en Openpay
//   OPENPAY_PRIVATE_KEY   Llave privada de Openpay (sk_...)
//   OPENPAY_WEBHOOK_USER  Usuario HTTP Basic configurado en Openpay -> Webhooks
//   OPENPAY_WEBHOOK_PASS  Contraseña HTTP Basic configurada en Openpay -> Webhooks
//   OPENPAY_SANDBOX       "true" para sandbox-api.openpay.mx; "false" o vacío para producción
//
// Despliegue: supabase functions deploy openpay-webhook --no-verify-jwt --project-ref crmytelmpleisfdfrxzu

const OPENPAY_MERCHANT_ID = (Deno.env.get("OPENPAY_MERCHANT_ID") ?? "").trim();
const OPENPAY_PRIVATE_KEY = (Deno.env.get("OPENPAY_PRIVATE_KEY") ?? "").trim();
const OPENPAY_WEBHOOK_USER = Deno.env.get("OPENPAY_WEBHOOK_USER") ?? "";
const OPENPAY_WEBHOOK_PASS = Deno.env.get("OPENPAY_WEBHOOK_PASS") ?? "";
const OPENPAY_SANDBOX = (Deno.env.get("OPENPAY_SANDBOX") ?? "").toLowerCase() === "true";
const OPENPAY_API = OPENPAY_SANDBOX ? "https://sandbox-api.openpay.mx" : "https://api.openpay.mx";

const SB_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SB_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

// Openpay Botón de pago puede anexar "-<timestamp>" al order_id enviado: extraemos el UUID inicial.
const LEADING_UUID = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i;
const TX_ID = /^[a-zA-Z0-9_-]{4,64}$/;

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

function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ba = enc.encode(a);
  const bb = enc.encode(b);
  if (ba.length !== bb.length || ba.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < ba.length; i++) {
    diff |= ba[i] ^ bb[i];
  }
  return diff === 0;
}

function verifyBasicAuth(req: Request): boolean {
  const auth = req.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Basic ")) return false;
  let decoded = "";
  try {
    decoded = atob(auth.slice(6).trim());
  } catch {
    return false;
  }
  const sep = decoded.indexOf(":");
  if (sep === -1) return false;
  const user = decoded.slice(0, sep);
  const pass = decoded.slice(sep + 1);
  return timingSafeEqual(user, OPENPAY_WEBHOOK_USER) && timingSafeEqual(pass, OPENPAY_WEBHOOK_PASS);
}

function mapStatus(eventType: string, chargeStatus: string): string {
  if (eventType === "charge.refunded" || eventType === "chargeback.accepted") return "refunded";
  switch (chargeStatus) {
    case "completed":
      return "paid";
    case "in_progress":
    case "charge_pending":
    case "pending":
      return "pending";
    case "failed":
    case "cancelled":
    case "expired":
      return "failed";
    case "refunded":
    case "chargeback_accepted":
      return "refunded";
    default:
      return "pending";
  }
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

const HANDLED_EVENTS = new Set([
  "charge.created",
  "charge.succeeded",
  "charge.failed",
  "charge.cancelled",
  "charge.refunded",
  "chargeback.created",
  "chargeback.accepted",
  "chargeback.rejected",
]);

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok");
  if (!OPENPAY_MERCHANT_ID || !OPENPAY_PRIVATE_KEY || !OPENPAY_WEBHOOK_USER || !OPENPAY_WEBHOOK_PASS || !SB_URL || !SB_KEY) {
    console.error("openpay-webhook: faltan secretos de configuración (OPENPAY_*, SUPABASE_*)");
    return new Response("config", { status: 500 });
  }

  if (!verifyBasicAuth(req)) {
    console.warn("openpay-webhook: credenciales HTTP Basic inválidas o ausentes");
    return new Response("unauthorized", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="openpay-webhook"' } });
  }

  let payload: any;
  try {
    payload = await req.json();
  } catch {
    return new Response("invalid json", { status: 400 });
  }

  const eventType = String(payload?.type ?? "");

  // 1) Alta/verificación de webhook desde el Dashboard de Openpay
  if (eventType === "verification") {
    const code = String(payload?.verification_code ?? "").trim();
    const eventDate = payload?.event_date ? String(payload.event_date) : null;
    if (code) {
      console.log("openpay-webhook: verification_code recibido:", code);
      const ins = await sb("openpay_webhook_verifications", {
        method: "POST",
        body: JSON.stringify({ verification_code: code, event_date: eventDate }),
      });
      if (!ins.ok) {
        console.error("openpay-webhook: no se pudo guardar verification_code", ins.status, await ins.text());
      }
    }
    return new Response("ok");
  }

  // Ignorar eventos no relacionados con cobros (payouts, fees, tipos futuros) respondiendo 200 OK.
  if (!HANDLED_EVENTS.has(eventType)) {
    return new Response("ignored");
  }

  const txId = String(payload?.transaction?.id ?? "");
  if (!TX_ID.test(txId)) {
    return new Response("ignored");
  }

  // 2) Consultar el cargo directamente en Openpay (no confiar solo en el cuerpo del webhook)
  const basicAuth = btoa(`${OPENPAY_PRIVATE_KEY}:`);
  let chargeRes: Response;
  try {
    chargeRes = await fetch(
      `${OPENPAY_API}/v1/${encodeURIComponent(OPENPAY_MERCHANT_ID)}/charges/${encodeURIComponent(txId)}`,
      { headers: { Authorization: `Basic ${basicAuth}` } },
    );
  } catch (err) {
    console.error("openpay-webhook: error de red consultando Openpay", txId, err);
    return new Response("openpay lookup failed", { status: 502 });
  }

  if (chargeRes.status === 404) {
    return new Response("charge not found");
  }
  if (!chargeRes.ok) {
    console.error("openpay-webhook: Openpay devolvió", chargeRes.status, txId);
    return new Response("openpay lookup failed", { status: 502 });
  }

  const charge = await safeJson(chargeRes);
  if (!charge || typeof charge !== "object") {
    return new Response("invalid charge response", { status: 502 });
  }

  const rawOrderId = String(charge.order_id ?? payload?.transaction?.order_id ?? "");
  const match = rawOrderId.match(LEADING_UUID);
  if (!match) {
    return new Response("ignored");
  }
  const orderId = match[1];

  const chargeStatus = String(charge.status ?? "");
  const newStatus = mapStatus(eventType, chargeStatus);
  const amount = Number(charge.amount);
  const currency = String(charge.currency ?? "MXN");

  const rpcRes = await sb("rpc/procesar_pago", {
    method: "POST",
    body: JSON.stringify({
      p_order_id: orderId,
      p_payment_id: txId,
      p_provider_status: `${eventType}:${chargeStatus}`,
      p_new_status: newStatus,
      p_amount: Number.isFinite(amount) ? amount : -1,
      p_currency: currency,
    }),
  });

  if (!rpcRes.ok) {
    console.error("openpay-webhook: error ejecutando procesar_pago", orderId, rpcRes.status, await rpcRes.text());
    return new Response("db error", { status: 500 });
  }

  const outcome = await safeJson(rpcRes);
  if (typeof outcome === "string" && outcome.startsWith("review_")) {
    console.warn("openpay-webhook: pedido enviado a revisión manual", { orderId, txId, outcome });
  }
  return new Response("ok");
});
