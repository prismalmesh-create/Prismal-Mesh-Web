"use client";

// Pestaña "Ventas" del panel /admin: indicadores para decidir con datos.
// Lee la tabla "orders" (solo administradores). No modifica nada.

import { useCallback, useEffect, useMemo, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { FREE_SHIPPING_FROM, formatMXN } from "@/lib/products";
import { puntoPorId } from "@/lib/puntos";

type Row = {
  created_at: string;
  status: string;
  total: number;
  discount?: number | null;
  items: { id: string; name: string; qty: number; price: number }[];
  customer: { city?: string; delivery?: string; punto?: string };
  delivery_status: string;
};

type Periodo = 7 | 30 | 90 | 0;
const PERIODOS: { id: Periodo; label: string }[] = [
  { id: 7, label: "7 días" },
  { id: 30, label: "30 días" },
  { id: 90, label: "90 días" },
  { id: 0, label: "Todo" },
];
const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const FRANJAS = [
  { label: "Madrugada (0–7)", from: 0, to: 7 },
  { label: "Mañana (7–12)", from: 7, to: 12 },
  { label: "Tarde (12–18)", from: 12, to: 18 },
  { label: "Noche (18–24)", from: 18, to: 24 },
];

const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)}%` : "—");

function Bars({ data, fmt = (n: number) => String(n) }: { data: { label: string; value: number }[]; fmt?: (n: number) => string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ul className="space-y-1.5">
      {data.map((d) => (
        <li key={d.label} className="grid grid-cols-[6.5rem_1fr_auto] items-center gap-2 text-sm">
          <span className="truncate text-brand-gray">{d.label}</span>
          <span className="h-3 overflow-hidden rounded-full bg-brand-black/5">
            <span className="block h-full rounded-full bg-brand-gold" style={{ width: `${(d.value / max) * 100}%` }} />
          </span>
          <span className="w-16 text-right font-medium">{fmt(d.value)}</span>
        </li>
      ))}
    </ul>
  );
}

function Card({ title, children, hint }: { title: string; children: React.ReactNode; hint?: string }) {
  return (
    <section className="rounded-2xl border border-brand-black/10 bg-white p-4">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-brand-gray">{title}</h3>
      <div className="mt-3">{children}</div>
      {hint && <p className="mt-3 text-xs leading-relaxed text-brand-gray">💡 {hint}</p>}
    </section>
  );
}

export default function SalesPanel({ sb }: { sb: SupabaseClient }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [periodo, setPeriodo] = useState<Periodo>(30);

  const load = useCallback(async () => {
    const { data, error } = await sb
      .from("orders")
      .select("created_at,status,total,discount,items,customer,delivery_status")
      .order("created_at", { ascending: false })
      .limit(5000);
    if (error) {
      console.error(error);
      setError("No se pudieron cargar las ventas.");
      return;
    }
    setRows((data ?? []) as Row[]);
  }, [sb]);

  useEffect(() => {
    void load();
  }, [load]);

  const m = useMemo(() => {
    if (!rows) return null;
    const desde = periodo ? Date.now() - periodo * 86_400_000 : 0;
    const enPeriodo = rows.filter((r) => new Date(r.created_at).getTime() >= desde);
    const pagados = enPeriodo.filter((r) => r.status === "paid");
    const abandonados = enPeriodo.filter((r) => r.status === "pending" || r.status === "failed");
    const ingresos = pagados.reduce((n, r) => n + Number(r.total), 0);
    const descuentos = pagados.reduce((n, r) => n + Number(r.discount ?? 0), 0);
    const productos = pagados.reduce((n, r) => n + r.items.reduce((k, i) => k + i.qty * Number(i.price), 0), 0);
    const envioCobrado = Math.max(0, Math.round((ingresos + descuentos - productos) * 100) / 100);
    const lugar = (r: Row) =>
      puntoPorId(r.customer?.punto ?? (r.customer?.delivery === "recoger" ? "san-nicolas" : ""))?.lugar ??
      (r.customer?.city || "Sin dato");
    const bajoMinimo = pagados.filter((r) => r.items.reduce((k, i) => k + i.qty * Number(i.price), 0) < FREE_SHIPPING_FROM).length;
    const unidades = pagados.reduce((n, r) => n + r.items.reduce((k, i) => k + i.qty, 0), 0);

    const porProducto = new Map<string, { label: string; qty: number; monto: number }>();
    for (const r of pagados)
      for (const i of r.items) {
        const p = porProducto.get(i.id) ?? { label: i.name, qty: 0, monto: 0 };
        p.qty += i.qty;
        p.monto += i.qty * Number(i.price);
        porProducto.set(i.id, p);
      }
    const top = Array.from(porProducto.values()).sort((a, b) => b.monto - a.monto).slice(0, 8);

    const juntos = new Map<string, number>();
    for (const r of pagados) {
      const ids = Array.from(new Set(r.items.map((i) => i.name))).sort();
      for (let a = 0; a < ids.length; a++)
        for (let b = a + 1; b < ids.length; b++) {
          const k = `${ids[a]} + ${ids[b]}`;
          juntos.set(k, (juntos.get(k) ?? 0) + 1);
        }
    }
    const combos = Array.from(juntos.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);

    const dias = DIAS.map((label) => ({ label, value: 0 }));
    const franjas = FRANJAS.map((f) => ({ label: f.label, value: 0 }));
    const municipios = new Map<string, number>();
    for (const r of pagados) {
      const d = new Date(r.created_at);
      dias[d.getDay()].value += 1;
      const h = d.getHours();
      const f = FRANJAS.findIndex((x) => h >= x.from && h < x.to);
      if (f >= 0) franjas[f].value += 1;
      const l = lugar(r);
      municipios.set(l, (municipios.get(l) ?? 0) + 1);
    }
    const entregados = pagados.filter((r) => r.delivery_status === "entregado").length;
    const fallidos = pagados.filter((r) => r.delivery_status === "no_entregado").length;

    return {
      pagados: pagados.length,
      abandonados: abandonados.length,
      ingresos,
      descuentos,
      ticket: pagados.length ? ingresos / pagados.length : 0,
      unidadesPorPedido: pagados.length ? unidades / pagados.length : 0,
      envioCobrado,
      bajoMinimo,
      top,
      combos,
      dias,
      franjas,
      municipios: Array.from(municipios.entries()).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value),
      entregados,
      fallidos,
    };
  }, [rows, periodo]);

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl">Ventas</h2>
        <button type="button" onClick={() => void load()} className="min-h-11 rounded-full border border-brand-black/25 bg-white px-4 text-sm font-medium">
          ↻ Actualizar
        </button>
      </div>

      <div className="mb-4 grid grid-cols-4 gap-1 rounded-full bg-brand-black/5 p-1" role="group" aria-label="Periodo">
        {PERIODOS.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={periodo === p.id}
            onClick={() => setPeriodo(p.id)}
            className={`h-10 rounded-full text-sm font-medium ${periodo === p.id ? "bg-brand-black text-brand-ivory" : ""}`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {error && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      {!m ? (
        <p className="text-brand-gray">Cargando…</p>
      ) : m.pagados === 0 && m.abandonados === 0 ? (
        <p className="rounded-xl border border-dashed border-brand-black/20 bg-white p-6 text-center text-brand-gray">
          Todavía no hay ventas en este periodo. Aquí verás ingresos, ticket promedio, productos estrella, combinaciones,
          días y horas de compra en cuanto lleguen los primeros pedidos.
        </p>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {[
              { t: "Ingresos", v: formatMXN(m.ingresos) },
              { t: "Pedidos pagados", v: String(m.pagados) },
              { t: "Ticket promedio", v: formatMXN(m.ticket) },
              { t: "Piezas por pedido", v: m.unidadesPorPedido.toFixed(1) },
            ].map((k) => (
              <div key={k.t} className="rounded-xl border border-brand-black/10 bg-white p-3">
                <p className="font-display text-2xl">{k.v}</p>
                <p className="text-xs text-brand-gray">{k.t}</p>
              </div>
            ))}
          </div>

          <Card
            title="Pagos terminados"
            hint="Si más de 3 de cada 10 personas no terminan de pagar, escríbeles con el botón de WhatsApp en Pedidos → Sin pagar."
          >
            <p className="text-sm">
              <strong>{pct(m.pagados, m.pagados + m.abandonados)}</strong> de quienes abren el pago lo terminan ({m.pagados} pagados,{" "}
              {m.abandonados} sin terminar).
            </p>
          </Card>

          <Card
            title="Entrega"
            hint={`Si muchos pedidos quedan abajo de ${formatMXN(FREE_SHIPPING_FROM)}, arma kits a ese precio para subir el ticket.`}
          >
            <ul className="space-y-1 text-sm">
              <li>
                Pedidos abajo de {formatMXN(FREE_SHIPPING_FROM)}: <strong>{m.bajoMinimo}</strong> de {m.pagados}
              </li>
              <li>
                Cobrado por recoger en puntos asociados: <strong>{formatMXN(m.envioCobrado)}</strong>
              </li>
              {m.descuentos > 0 && (
                <li>
                  Descuentos por cupones: <strong>− {formatMXN(m.descuentos)}</strong>
                </li>
              )}
              <li>
                Entregados: <strong>{m.entregados}</strong> · No se entregaron: <strong>{m.fallidos}</strong>
              </li>
            </ul>
          </Card>

          <Card title="Productos estrella (por dinero)" hint="Pon los primeros 2–3 hasta arriba de la tienda (Productos → flechas) y úsalos en tus anuncios.">
            <Bars data={m.top.map((t) => ({ label: t.label, value: t.monto }))} fmt={(n) => formatMXN(n)} />
          </Card>

          {m.combos.length > 0 && (
            <Card title="Se compran juntos" hint="Estas parejas son kits naturales: véndelos juntos con un pequeño descuento.">
              <ul className="space-y-1 text-sm">
                {m.combos.map(([k, n]) => (
                  <li key={k}>
                    {k} — <strong>{n}</strong> {n === 1 ? "vez" : "veces"}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card title="Día de la semana" hint="Publica en redes y estados de WhatsApp un día antes de tus días fuertes.">
            <Bars data={m.dias} />
          </Card>

          <Card title="Hora del día" hint="Programa tus publicaciones y anuncios para que salgan 1–2 horas antes de la franja más fuerte.">
            <Bars data={m.franjas} />
          </Card>

          <Card title="Punto de recogida" hint="Concentra volantes y anuncios cerca del punto que más vende; prueba promociones en el que menos.">
            <Bars data={m.municipios} />
          </Card>
        </div>
      )}
    </section>
  );
}
