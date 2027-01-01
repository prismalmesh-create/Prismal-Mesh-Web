"use client";

// Pestaña "Pedidos" del panel /admin: logística de entregas.
// Lee la tabla "orders" (solo administradores, por RLS) y cambia únicamente los datos de entrega:
// delivery_status, delivery_notes, delivered_at. El estado del pago lo escribe el webhook de Mercado Pago.

import { useCallback, useEffect, useMemo, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { FREE_SHIPPING_FROM, SHIPPING_FEE, formatMXN } from "@/lib/products";
import { puntoPorId, type Punto } from "@/lib/puntos";
import { printOrderLabels } from "./printLabels";

export type Delivery = "pendiente" | "preparando" | "en_camino" | "en_punto" | "entregado" | "no_entregado" | "cancelado";

type Item = { id: string; name: string; qty: number; price: number };
type Customer = {
  name: string;
  email: string;
  phone: string;
  street: string;
  neighborhood: string;
  zip: string;
  city: string;
  state: string;
  notes?: string;
  delivery?: "domicilio" | "recoger";
  punto?: string; // id del punto de recogida (pedidos nuevos)
};
export type Order = {
  id: string;
  created_at: string;
  status: string; // pago: pending | paid | failed | refunded | review
  review_reason?: string | null; // amount_mismatch | currency_mismatch | out_of_stock
  total: number;
  items: Item[];
  customer: Customer;
  mp_payment_id: string | null;
  delivery_status: Delivery;
  delivery_notes: string | null;
  delivered_at: string | null;
  delivery_pin?: string | null;
};

const PAGO: Record<string, { label: string; cls: string }> = {
  paid: { label: "Pagado", cls: "bg-green-100 text-green-900" },
  pending: { label: "Sin pagar", cls: "bg-brand-black/10 text-brand-gray" },
  failed: { label: "Pago fallido", cls: "bg-red-100 text-red-900" },
  refunded: { label: "Reembolsado", cls: "bg-purple-100 text-purple-900" },
  review: { label: "Revisar pago", cls: "bg-amber-100 text-amber-900" },
};

export const ENTREGA: Record<Delivery, { label: string; cls: string }> = {
  pendiente: { label: "Por preparar", cls: "bg-amber-100 text-amber-900" },
  preparando: { label: "Preparando", cls: "bg-sky-100 text-sky-900" },
  en_camino: { label: "En camino al punto", cls: "bg-indigo-100 text-indigo-900" },
  en_punto: { label: "Listo en el punto", cls: "bg-emerald-100 text-emerald-900" },
  entregado: { label: "Entregado", cls: "bg-green-100 text-green-900" },
  no_entregado: { label: "No se entregó", cls: "bg-red-100 text-red-900" },
  cancelado: { label: "Cancelado", cls: "bg-brand-black/10 text-brand-gray" },
};

// Siguiente paso normal de cada estado (botón principal).
const NEXT: Partial<Record<Delivery, { to: Delivery; label: string }>> = {
  pendiente: { to: "preparando", label: "Empezar a preparar" },
  preparando: { to: "en_camino", label: "Salió al punto" },
  en_camino: { to: "en_punto", label: "Ya está en el punto" },
  en_punto: { to: "entregado", label: "Marcar entregado" },
  no_entregado: { to: "en_punto", label: "Listo en el punto" },
};

const ACTIVOS: Delivery[] = ["pendiente", "preparando", "en_camino", "en_punto"];

type Filtro = "por_entregar" | "entregados" | "problemas" | "sin_pagar" | "todos";
const FILTROS: { id: Filtro; label: string }[] = [
  { id: "por_entregar", label: "Por entregar" },
  { id: "problemas", label: "Problemas" },
  { id: "entregados", label: "Entregados" },
  { id: "sin_pagar", label: "Sin pagar" },
  { id: "todos", label: "Todos" },
];

const enFiltro = (o: Order, f: Filtro) => {
  const pagado = o.status === "paid";
  switch (f) {
    case "por_entregar":
      return pagado && ACTIVOS.includes(o.delivery_status);
    case "entregados":
      return o.delivery_status === "entregado";
    case "problemas":
      return o.status === "review" || o.status === "refunded" || o.delivery_status === "no_entregado";
    case "sin_pagar":
      return o.status === "pending" || o.status === "failed";
    default:
      return true;
  }
};

export const folio = (id: string) => id.slice(0, 6).toUpperCase();
const puntoDe = (o: Order): Punto | undefined =>
  puntoPorId(o.customer.punto ?? (o.customer.delivery === "recoger" ? "san-nicolas" : ""));
const esRecoger = (o: Order) => !!puntoDe(o);
// Pedidos que se llevan a un negocio asociado (todo menos San Nicolás).
const vaAPunto = (o: Order) => {
  const p = puntoDe(o);
  return !!p && p.id !== "san-nicolas";
};
const nombrePunto = (p: Punto) => (p.negocio ? `${p.negocio} (${p.lugar})` : p.lugar);
const etiqueta = (o: Order, d: Delivery) => {
  if (!esRecoger(o)) return ENTREGA[d].label;
  if (d === "en_punto") return vaAPunto(o) ? `Listo en ${puntoDe(o)?.negocio || "el punto"}` : "Listo para recoger";
  if (d === "en_camino") return vaAPunto(o) ? "En camino al punto" : "Listo para recoger";
  if (d === "preparando" && vaAPunto(o)) return "Preparando / por llevar";
  return ENTREGA[d].label;
};
const fecha = (iso: string) =>
  new Date(iso).toLocaleString("es-MX", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const subtotal = (o: Order) => o.items.reduce((n, i) => n + i.qty * Number(i.price), 0);
const envio = (o: Order) => Math.max(0, Math.round((Number(o.total) - subtotal(o)) * 100) / 100);

const direccion = (c: Customer) => `${c.street}, Col. ${c.neighborhood}, ${c.zip} ${c.city}, ${c.state}`;
const mapsUrl = (c: Customer) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(direccion(c))}`;
const wa = (phone: string | null, text: string) =>
  `https://wa.me/${phone ? `52${phone}` : ""}?text=${encodeURIComponent(text)}`;

// Mensaje con todo lo que necesita el repartidor.
function textoRepartidor(o: Order) {
  const c = o.customer;
  const pt = puntoDe(o);
  if (pt) {
    return [
      `📦 Pedido #${folio(o.id)} – Prismal Mesh`,
      `🏪 Llevar a: ${nombrePunto(pt)}${pt.direccion ? ` – ${pt.direccion}` : ""}`,
      `👤 Cliente: ${c.name} · 📞 ${c.phone}`,
      "",
      ...o.items.map((i) => `• ${i.qty} × ${i.name}`),
      "",
      o.status === "paid" ? "💳 YA PAGADO (no cobrar)" : `💳 COBRAR ${formatMXN(Number(o.total))}`,
    ].join("\n");
  }
  const cobro = o.status === "paid" ? "YA PAGADO (no cobrar)" : `COBRAR ${formatMXN(Number(o.total))}`;
  return [
    `📦 Pedido #${folio(o.id)} – Prismal Mesh`,
    `👤 ${c.name}`,
    `📞 ${c.phone}`,
    `📍 ${direccion(c)}`,
    c.notes ? `📝 Referencias: ${c.notes}` : "",
    `🗺️ ${mapsUrl(c)}`,
    "",
    ...o.items.map((i) => `• ${i.qty} × ${i.name}`),
    "",
    `💳 ${cobro}`,
  ]
    .filter((l, k, a) => l !== "" || a[k - 1] !== "")
    .join("\n");
}

const textoCliente = (o: Order, d: Delivery) => {
  const nombre = o.customer.name.split(" ")[0];
  const pt = puntoDe(o);
  if (pt) {
    const donde = pt.direccion
      ? `en ${nombrePunto(pt)}, ${pt.direccion}`
      : `en nuestro mostrador de ${pt.lugar}. Te comparto la ubicación:`;
    const horario = pt.horario.length ? ` Horario: ${pt.horario.map((h) => `${h.dias} ${h.horas}`).join("; ")}.` : "";
    if (d === "en_punto" || (!vaAPunto(o) && d === "en_camino") || d === "no_entregado")
      return `Hola ${nombre}, te saludamos de Prismal Mesh 👋 Tu pedido #${folio(o.id)} ya está listo para recoger ${donde}${pt.direccion ? "." : ""}${horario} Muestra tu código QR (o folio + PIN de 4 dígitos) en prismalmesh.com/pedidos/ al recoger.`;
    if (d === "en_camino")
      return `Hola ${nombre}, te saludamos de Prismal Mesh 👋 Tu pedido #${folio(o.id)} ya va en camino a ${nombrePunto(pt)}. Te avisamos en cuanto llegue al mostrador.`;
    if (d === "entregado") return `Hola ${nombre}, gracias por recoger tu pedido #${folio(o.id)} de Prismal Mesh. ¡Que lo disfrutes!`;
    return `Hola ${nombre}, te saludamos de Prismal Mesh 👋 Recibimos tu pedido #${folio(o.id)} para recoger en ${pt.lugar}. Te avisamos por aquí cuando esté listo.`;
  }
  if (d === "en_camino")
    return `Hola ${nombre}, te saludamos de Prismal Mesh 👋 Tu pedido #${folio(o.id)} ya va en camino a tu domicilio. ¡Gracias por tu compra!`;
  if (d === "entregado")
    return `Hola ${nombre}, tu pedido #${folio(o.id)} de Prismal Mesh fue entregado. ¡Gracias por tu compra! Si tienes cualquier duda, aquí estamos.`;
  if (d === "no_entregado")
    return `Hola ${nombre}, te saludamos de Prismal Mesh. Intentamos entregar tu pedido #${folio(o.id)} pero no pudimos. ¿A qué hora te queda bien que volvamos?`;
  return `Hola ${nombre}, te saludamos de Prismal Mesh 👋 Recibimos tu pedido #${folio(o.id)} y ya lo estamos preparando.`;
};

// Pedido sin pagar: ofrecer ayuda (sin presionar). Se manda una sola vez.
const textoRecuperar = (o: Order) => {
  const nombre = o.customer.name.split(" ")[0];
  const prods = o.items.map((i) => i.name).join(", ");
  return `Hola ${nombre}, te saludamos de Prismal Mesh 👋 Vimos que tu pedido (${prods}) se quedó sin terminar de pagar. ¿Tuviste algún problema con el pago? Con gusto te ayudamos. Si ya no lo quieres, no te preocupes, no hay ningún compromiso.`;
};

// Lista del día para el repartidor: pedidos activos agrupados por municipio.
function textoRuta(orders: Order[]) {
  const grupos = new Map<string, Order[]>();
  for (const o of orders) {
    const pt = puntoDe(o);
    const k = pt ? `${nombrePunto(pt)}${pt.direccion ? ` – ${pt.direccion}` : ""}` : o.customer.city || "Sin dato";
    grupos.set(k, [...(grupos.get(k) ?? []), o]);
  }
  const hoy = new Date().toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" });
  const out = [`🚚 Paquetes Prismal Mesh para los puntos – ${hoy}`, `${orders.length} ${orders.length === 1 ? "pedido" : "pedidos"}`, ""];
  for (const [city, list] of Array.from(grupos.entries())) {
    out.push(`━━ ${city.toUpperCase()} (${list.length}) ━━`);
    for (const o of list) {
      out.push(`#${folio(o.id)} · ${o.customer.name} · ${o.customer.phone}`);
      if (!puntoDe(o)) {
        out.push(`   ${o.customer.street}, Col. ${o.customer.neighborhood}`);
        if (o.customer.notes) out.push(`   Ref.: ${o.customer.notes}`);
      }
      out.push(`   ${o.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}`);
      out.push(`   ${o.status === "paid" ? "Pagado" : `Cobrar ${formatMXN(Number(o.total))}`}`);
      if (!puntoDe(o)) out.push(`   ${mapsUrl(o.customer)}`);
      out.push("");
    }
  }
  return out.join("\n").trim();
}

const toOrder = (r: Record<string, unknown>): Order => ({
  id: String(r.id),
  created_at: String(r.created_at),
  status: String(r.status),
  review_reason: (r.review_reason as string) ?? null,
  total: Number(r.total),
  items: Array.isArray(r.items) ? (r.items as Item[]) : [],
  customer: (r.customer ?? {}) as Customer,
  mp_payment_id: (r.mp_payment_id as string) ?? null,
  delivery_status: (r.delivery_status as Delivery) ?? "pendiente",
  delivery_notes: (r.delivery_notes as string) ?? null,
  delivered_at: (r.delivered_at as string) ?? null,
  delivery_pin: typeof r.delivery_pin === "string" ? r.delivery_pin : null,
});

const btn = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-medium transition-colors disabled:opacity-50";
const btnDark = `${btn} bg-brand-black text-brand-ivory hover:bg-brand-goldDark`;
const btnLine = `${btn} border border-brand-black/25 bg-white hover:border-brand-black`;
const btnWa = `${btn} bg-[#1f8f4e] text-white hover:bg-[#177a41]`;

async function copiar(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export default function OrdersPanel({ sb, onCount }: { sb: SupabaseClient; onCount?: (n: number) => void }) {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [filtro, setFiltro] = useState<Filtro>("por_entregar");
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");

  const load = useCallback(async () => {
    const baseCols = "id,created_at,status,total,items,customer,mp_payment_id,delivery_status,delivery_notes,delivered_at";
    const first = await sb
      .from("orders")
      .select(`${baseCols},review_reason,delivery_pin`)
      .order("created_at", { ascending: false })
      .limit(300);
    let data: unknown[] | null = first.data as unknown[] | null;
    let queryError = first.error;
    if (queryError?.code === "42703") {
      const fallback = await sb.from("orders").select(baseCols).order("created_at", { ascending: false }).limit(300);
      data = fallback.data as unknown[] | null;
      queryError = fallback.error;
    }
    if (queryError) {
      console.error(queryError);
      setError("No se pudieron cargar los pedidos.");
      return;
    }
    setError("");
    setOrders(((data ?? []) as Record<string, unknown>[]).map(toOrder));
  }, [sb]);

  // Carga al abrir y se actualiza sola cada minuto.
  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), 60_000);
    return () => clearInterval(t);
  }, [load]);

  const porEntregar = useMemo(() => (orders ?? []).filter((o) => enFiltro(o, "por_entregar")), [orders]);
  // Lista para llevar a puntos asociados (pedidos que aún no llegan al punto).
  const ruta = useMemo(
    () => porEntregar.filter((o) => (vaAPunto(o) || !esRecoger(o)) && (o.delivery_status === "pendiente" || o.delivery_status === "preparando")),
    [porEntregar]
  );
  useEffect(() => onCount?.(porEntregar.length), [porEntregar.length, onCount]);

  const cuenta = (f: Filtro) => (orders ?? []).filter((o) => enFiltro(o, f)).length;
  const lista = (orders ?? []).filter((o) => enFiltro(o, filtro));

  const flash = (t: string) => {
    setAviso(t);
    setTimeout(() => setAviso(""), 2500);
  };

  async function imprimir(target: Order[]) {
    if (target.length === 0) return;
    const ok = await printOrderLabels(target);
    if (!ok) flash("Permite ventanas emergentes para imprimir etiquetas.");
  }

  async function setDelivery(o: Order, to: Delivery, notes?: string) {
    const patch: Record<string, unknown> = {
      delivery_status: to,
      updated_at: new Date().toISOString(),
      delivered_at: to === "entregado" ? new Date().toISOString() : null,
    };
    if (notes !== undefined) patch.delivery_notes = notes || null;
    const prev = orders;
    setOrders((list) => list?.map((x) => (x.id === o.id ? { ...x, ...(patch as Partial<Order>) } : x)) ?? null);
    const { error } = await sb.from("orders").update(patch).eq("id", o.id);
    if (error) {
      console.error(error);
      setOrders(prev);
      setError("No se pudo guardar el cambio. Revisa tu conexión.");
    }
  }

  async function saveNotes(o: Order, notes: string) {
    const { error } = await sb.from("orders").update({ delivery_notes: notes || null, updated_at: new Date().toISOString() }).eq("id", o.id);
    if (error) setError("No se pudo guardar la nota.");
    else {
      setOrders((list) => list?.map((x) => (x.id === o.id ? { ...x, delivery_notes: notes || null } : x)) ?? null);
      flash("Nota guardada");
    }
  }

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl">Pedidos</h2>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btnLine} onClick={() => void load()}>
            ↻ Actualizar
          </button>
          {porEntregar.length > 0 && (
            <button type="button" className={btnDark} onClick={() => void imprimir(porEntregar)}>
              🏷️ Imprimir etiquetas ({porEntregar.length})
            </button>
          )}
          {ruta.length > 0 && (
            <>
              <a className={btnWa} href={wa(null, textoRuta(ruta))} target="_blank" rel="noreferrer">
                Lista de ruta (WhatsApp)
              </a>
              <button
                type="button"
                className={btnLine}
                onClick={async () => flash((await copiar(textoRuta(ruta))) ? "Ruta copiada" : "No se pudo copiar")}
              >
                Copiar lista
              </button>
            </>
          )}
        </div>
      </div>

      {/* Resumen rápido */}
      <div className="mb-4 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
        {(["pendiente", "preparando", "en_camino", "en_punto"] as Delivery[]).map((d) => (
          <div key={d} className="rounded-xl border border-brand-black/10 bg-white p-3">
            <p className="font-display text-3xl">{porEntregar.filter((o) => o.delivery_status === d).length}</p>
            <p className="text-xs text-brand-gray">{ENTREGA[d].label}</p>
          </div>
        ))}
      </div>

      <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4" role="group" aria-label="Filtrar pedidos">
        {FILTROS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filtro === f.id}
            onClick={() => setFiltro(f.id)}
            className={`h-11 shrink-0 rounded-full border px-4 text-sm font-medium ${
              filtro === f.id ? "border-brand-black bg-brand-black text-brand-ivory" : "border-brand-black/20 bg-white"
            }`}
          >
            {f.label} <span className="opacity-60">({orders ? cuenta(f.id) : "…"})</span>
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      )}
      {aviso && (
        <p role="status" className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-brand-black px-5 py-3 text-sm text-brand-ivory shadow-xl">
          {aviso}
        </p>
      )}

      {orders === null ? (
        <p className="text-brand-gray">Cargando pedidos…</p>
      ) : lista.length === 0 ? (
        <p className="rounded-xl border border-dashed border-brand-black/20 bg-white p-6 text-center text-brand-gray">
          {filtro === "por_entregar" ? "No hay pedidos pendientes de entregar. 🎉" : "No hay pedidos en esta lista."}
        </p>
      ) : (
        <ul className="space-y-3">
          {lista.map((o) => (
            <OrderCard
              key={o.id}
              o={o}
              onDelivery={(to, notes) => setDelivery(o, to, notes)}
              onNotes={(n) => saveNotes(o, n)}
              onCopy={async () => flash((await copiar(textoRepartidor(o))) ? "Pedido copiado" : "No se pudo copiar")}
              onPrint={() => void imprimir([o])}
            />
          ))}
        </ul>
      )}

      <p className="mt-6 text-xs text-brand-gray">
        Recoger en San Nicolás: gratis. En puntos asociados: {formatMXN(SHIPPING_FEE)} en compras menores a {formatMXN(FREE_SHIPPING_FROM)}. Se muestran los últimos 300 pedidos; la lista se
        actualiza sola cada minuto.
      </p>
    </section>
  );
}

function OrderCard({
  o,
  onDelivery,
  onNotes,
  onCopy,
  onPrint,
}: {
  o: Order;
  onDelivery: (to: Delivery, notes?: string) => void;
  onNotes: (n: string) => void;
  onCopy: () => void;
  onPrint: () => void;
}) {
  const [open, setOpen] = useState(ACTIVOS.includes(o.delivery_status) && o.status === "paid");
  const [notes, setNotes] = useState(o.delivery_notes ?? "");
  const [lastSyncedNotes, setLastSyncedNotes] = useState(o.delivery_notes ?? "");
  useEffect(() => {
    const incoming = o.delivery_notes ?? "";
    if (incoming !== lastSyncedNotes) {
      if (notes === lastSyncedNotes) setNotes(incoming);
      setLastSyncedNotes(incoming);
    }
  }, [o.delivery_notes, lastSyncedNotes, notes]);

  const c = o.customer;
  const pago = PAGO[o.status] ?? { label: o.status, cls: "bg-brand-black/10" };
  const ent = { ...ENTREGA[o.delivery_status], label: etiqueta(o, o.delivery_status) };
  const recoger = esRecoger(o);
  const nextBase = o.status === "paid" ? NEXT[o.delivery_status] : undefined;
  const next =
    nextBase && recoger
      ? !vaAPunto(o) && o.delivery_status === "preparando"
        ? { to: "en_punto" as Delivery, label: "Listo para recoger" }
        : !vaAPunto(o) && o.delivery_status === "en_camino"
          ? { to: "entregado" as Delivery, label: "Ya lo recogió" }
          : {
              ...nextBase,
              label:
                nextBase.to === "en_punto"
                  ? vaAPunto(o)
                    ? `Ya está en ${puntoDe(o)?.negocio || "el punto"}`
                    : "Listo para recoger"
                  : nextBase.to === "entregado"
                    ? "Ya lo recogió"
                    : nextBase.label,
            }
      : nextBase;
  const env = envio(o);

  const reviewMsg =
    o.review_reason === "out_of_stock"
      ? "Pago recibido pero sin stock suficiente al descontar inventario. Verifica existencias o gestiona reembolso en Mercado Pago"
      : o.review_reason === "currency_mismatch"
        ? "La moneda del pago no coincide con MXN. Revisa la operación en Mercado Pago"
        : "El monto o la disponibilidad requieren verificación. Revisa el pago en Mercado Pago";

  return (
    <li className="overflow-hidden rounded-2xl border border-brand-black/10 bg-white shadow-sm">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full items-start justify-between gap-3 p-4 text-left">
        <div className="min-w-0">
          <p className="font-semibold">
            #{folio(o.id)} · {c.name}
          </p>
          <p className="mt-0.5 text-sm text-brand-gray">
            {fecha(o.created_at)} · {puntoDe(o) ? `Recoge en ${puntoDe(o)!.lugar}` : c.city}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${pago.cls}`}>{pago.label}</span>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${ent.cls}`}>{ent.label}</span>
            {recoger && <span className="rounded-full bg-brand-gold/30 px-2.5 py-0.5 text-xs font-semibold">🏪 {puntoDe(o)?.lugar}</span>}
          </div>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-display text-xl">{formatMXN(Number(o.total))}</p>
          <p className="text-xs text-brand-gray">{open ? "Ocultar ▲" : "Ver ▼"}</p>
        </div>
      </button>

      {open && (
        <div className="space-y-4 border-t border-brand-black/10 p-4">
          {o.status === "review" && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              {reviewMsg}
              {o.mp_payment_id ? ` (operación ${o.mp_payment_id})` : ""} antes de entregar.
            </p>
          )}
          {o.status === "refunded" && (
            <p className="rounded-lg bg-purple-50 p-3 text-sm text-purple-900">
              Este pago fue reembolsado o tuvo un contracargo en Mercado Pago{o.mp_payment_id ? ` (operación ${o.mp_payment_id})` : ""}. No entregues el pedido.
            </p>
          )}
          {(o.status === "pending" || o.status === "failed") && (
            <div className="rounded-lg bg-brand-black/5 p-3 text-sm text-brand-gray">
              <p>
                Este pedido no está pagado: el cliente abrió el pago pero no lo terminó. No lo entregues sin confirmar el pago.
              </p>
              <p className="mt-2">
                Muchas veces fue un problema con la tarjeta o se distrajo. Un mensaje amable recupera varias de estas ventas:
              </p>
              <a className={`${btnWa} mt-2`} href={wa(c.phone, textoRecuperar(o))} target="_blank" rel="noreferrer">
                Preguntarle si necesita ayuda
              </a>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {recoger ? (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-brand-gray">
                  Recoge en {puntoDe(o)?.lugar}
                </h3>
                <p className="mt-1 font-medium">{c.name}</p>
                <p className="text-sm text-brand-gray">
                  {vaAPunto(o)
                    ? `El repartidor lo lleva a ${nombrePunto(puntoDe(o)!)}. Marca "Ya está en el punto" cuando llegue y avisa al cliente.`
                    : "Mándale la ubicación exacta por WhatsApp cuando esté listo."}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a className={btnLine} href={`tel:${c.phone}`}>
                    📞 {c.phone}
                  </a>
                  <a className={btnLine} href={`mailto:${c.email}`}>
                    ✉️ Correo
                  </a>
                </div>
              </div>
            ) : (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-brand-gray">Entregar a</h3>
              <p className="mt-1 font-medium">{c.name}</p>
              <p className="text-sm">{c.street}</p>
              <p className="text-sm">
                Col. {c.neighborhood}, CP {c.zip}
              </p>
              <p className="text-sm">
                {c.city}, {c.state}
              </p>
              {c.notes && <p className="mt-1 rounded bg-brand-gold/15 p-2 text-sm">📝 {c.notes}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                <a className={btnLine} href={mapsUrl(c)} target="_blank" rel="noreferrer">
                  🗺️ Mapa
                </a>
                <a className={btnLine} href={`tel:${c.phone}`}>
                  📞 {c.phone}
                </a>
                <a className={btnLine} href={`mailto:${c.email}`}>
                  ✉️ Correo
                </a>
              </div>
            </div>
            )}

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-brand-gray">Productos</h3>
              <ul className="mt-1 divide-y divide-brand-black/10 text-sm">
                {o.items.map((i) => (
                  <li key={i.id} className="flex justify-between gap-3 py-1.5">
                    <span>
                      <strong>{i.qty}×</strong> {i.name}
                    </span>
                    <span className="shrink-0">{formatMXN(i.qty * Number(i.price))}</span>
                  </li>
                ))}
                <li className="flex justify-between py-1.5 text-brand-gray">
                  <span>{recoger ? "Recoger en mostrador" : "Envío"}</span>
                  <span>{env === 0 ? "Gratis" : formatMXN(env)}</span>
                </li>
                <li className="flex justify-between py-1.5 font-semibold">
                  <span>Total</span>
                  <span>{formatMXN(Number(o.total))}</span>
                </li>
              </ul>
            </div>
          </div>

          {o.status === "paid" && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-brand-gray">Entrega</h3>
                {o.delivery_pin && (
                  <span className="rounded-full bg-brand-black/5 px-3 py-0.5 font-mono text-xs font-semibold text-brand-black">
                    PIN cliente: {o.delivery_pin}
                  </span>
                )}
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {next && (
                  <button type="button" className={btnDark} onClick={() => onDelivery(next.to)}>
                    {next.label} →
                  </button>
                )}
                <button type="button" className={btnLine} onClick={onPrint}>
                  🏷️ Imprimir etiqueta
                </button>
                {o.delivery_status !== "no_entregado" && o.delivery_status !== "entregado" && (
                  <button type="button" className={btnLine} onClick={() => onDelivery("no_entregado")}>
                    No se pudo entregar
                  </button>
                )}
                <label className="ml-auto flex items-center gap-2 text-sm text-brand-gray">
                  Cambiar a
                  <select
                    value={o.delivery_status}
                    onChange={(e) => onDelivery(e.target.value as Delivery)}
                    className="h-11 rounded-full border border-brand-black/25 bg-white px-3 text-sm text-brand-black"
                  >
                    {(Object.keys(ENTREGA) as Delivery[]).map((d) => (
                      <option key={d} value={d}>
                        {etiqueta(o, d)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {o.delivered_at && <p className="mt-2 text-sm text-green-800">Entregado el {fecha(o.delivered_at)}</p>}
            </div>
          )}

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-brand-gray">Avisos por WhatsApp</h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {(!recoger || vaAPunto(o)) && (
                <a className={btnWa} href={wa(null, textoRepartidor(o))} target="_blank" rel="noreferrer">
                  Mandar al repartidor
                </a>
              )}
              <a className={btnWa} href={wa(c.phone, textoCliente(o, o.delivery_status))} target="_blank" rel="noreferrer">
                Avisar al cliente
              </a>
              <button type="button" className={btnLine} onClick={onCopy}>
                Copiar datos
              </button>
            </div>
            <p className="mt-1 text-xs text-brand-gray">
              “Avisar al cliente” abre WhatsApp con un mensaje según el estado actual ({etiqueta(o, o.delivery_status).toLowerCase()}); puedes editarlo antes de enviar.
            </p>
          </div>

          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-brand-gray" htmlFor={`n-${o.id}`}>
              Notas internas (no las ve el cliente)
            </label>
            <div className="mt-1 flex gap-2">
              <input
                id={`n-${o.id}`}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={300}
                placeholder="Ej.: entregado a su hermana, volver a las 5 pm…"
                className="h-11 min-w-0 flex-1 rounded-xl border border-brand-black/25 px-3 text-base"
              />
              <button type="button" className={btnLine} disabled={notes === (o.delivery_notes ?? "")} onClick={() => onNotes(notes)}>
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}
    </li>
  );
}
