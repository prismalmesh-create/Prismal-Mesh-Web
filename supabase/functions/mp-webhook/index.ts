// Supabase Edge Function (Deno): recibe los avisos de Mercado Pago y actualiza
// el estado del pedido. No confía en el aviso: consulta el pago directamente a
// Mercado Pago con tu Access Token, y revisa que el monto coincida con el pedido.
//
// Cuando un pedido pasa a "paid" por primera vez, también descuenta el stock de los
// productos (función SQL descontar_stock). Si no alcanza el stock, el pedido queda en
// "review" para resolverlo a mano (p. ej. reembolsar).
//
// Despliegue: supabase functions deploy mp-webhook --no-verify-jwt

const MP_TOKEN = Deno.env.get("MP_ACCESS_TOKEN") ?? "";
const SB_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SB_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
    case "approved": return "paid";
    case "pending":
    case "in_process":
    case "authorized": return "pending";
    case "rejected":
    case "cancelled": return "failed";
    case "refunded":
    case "charged_back": return "refunded";
    default: return "pending";
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok");
  if (!MP_TOKEN || !SB_URL || !SB_KEY) return new Response("config", { status: 500 });

  const url = new URL(req.url);
  let payload: any = {};
  try {
    payload = await req.json();
  } catch { /* algunos avisos vienen sin cuerpo */ }

  const type = url.searchParams.get("type") ?? url.searchParams.get("topic") ?? payload?.type;
  const paymentId = String(url.searchParams.get("data.id") ?? url.searchParams.get("id") ?? payload?.data?.id ?? "");
  if (type !== "payment" || !/^\d+$/.test(paymentId)) return new Response("ignored");

  const payRes = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
    headers: { Authorization: `Bearer ${MP_TOKEN}` },
  });
  if (!payRes.ok) return new Response("payment lookup failed", { status: 502 });
  const payment = await payRes.json();

  const orderId = String(payment.external_reference ?? "");
  if (!UUID.test(orderId)) return new Response("ignored");

  const orderRes = await sb(`orders?id=eq.${orderId}&select=total,items`);
  const rows = await orderRes.json();
  if (!orderRes.ok || !rows?.[0]) return new Response("order not found");

  let status = mapStatus(String(payment.status));
  if (status === "paid" && Number(payment.transaction_amount) !== Number(rows[0].total)) {
    status = "review"; // el monto pagado no coincide: revisar a mano
  }

  const patch = {
    status,
    mp_status: payment.status,
    mp_payment_id: paymentId,
    updated_at: new Date().toISOString(),
  };

  if (status !== "paid") {
    const upd = await sb(`orders?id=eq.${orderId}`, { method: "PATCH", body: JSON.stringify(patch) });
    if (!upd.ok) return new Response("update failed", { status: 500 });
    return new Response("ok");
  }

  // Pago aprobado: el cambio a "paid" solo cuenta si el pedido aún no estaba pagado.
  // Así, si Mercado Pago avisa varias veces, el stock se descuenta una sola vez.
  const upd = await sb(`orders?id=eq.${orderId}&status=neq.paid`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(patch),
  });
  if (!upd.ok) return new Response("update failed", { status: 500 });
  const changed = await upd.json();
  if (!Array.isArray(changed) || changed.length === 0) return new Response("ok"); // ya estaba pagado

  const lines = (rows[0].items ?? []).map((l: any) => ({ id: l.id, qty: l.qty }));
  const stockRes = await sb("rpc/descontar_stock", {
    method: "POST",
    body: JSON.stringify({ p_items: lines }),
  });
  if (!stockRes.ok) {
    console.error("No se pudo descontar el stock", orderId, await stockRes.text());
    await sb(`orders?id=eq.${orderId}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "review", updated_at: new Date().toISOString() }),
    });
  }
  return new Response("ok");
});
