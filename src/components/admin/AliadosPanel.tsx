"use client";

// Pestaña "Aliados" del panel /admin: alta de negocios aliados (con su usuario para /proveedor),
// comisión de cada uno, cuánto se ha vendido de sus productos y cuánto se les debe.

import { useCallback, useEffect, useMemo, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/config";
import { formatMXN } from "@/lib/products";
import { PUNTOS } from "@/lib/puntos";
import { btnDark, btnLine, field } from "./AdminApp";

type Supplier = { id: string; nombre: string; comision: number; punto: string | null; activo: boolean; created_at: string };
type Pago = { id: string; supplier_id: string; monto: number; nota: string | null; created_at: string };
type Item = { id: string; name: string; qty: number; price: number; supplier_id?: string | null; supplier_commission?: number };
type Orden = { id: string; created_at: string; status: string; delivery_status?: string; items: Item[] };
type ResumenSql = { supplier_id: string; piezas: number; vendido: number; su_parte: number; pagado: number; saldo: number };

const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-MX", { day: "numeric", month: "short" });

export default function AliadosPanel({ sb }: { sb: SupabaseClient }) {
  const [sups, setSups] = useState<Supplier[] | null>(null);
  const [pagos, setPagos] = useState<Pago[]>([]);
  const [ordenes, setOrdenes] = useState<Orden[]>([]);
  const [resumenSql, setResumenSql] = useState<Record<string, ResumenSql> | null>(null);
  const [prodSup, setProdSup] = useState<Record<string, string>>({}); // producto -> aliado
  const [nuevo, setNuevo] = useState(false);
  const [creado, setCreado] = useState<{ email: string; password: string; nombre: string } | null>(null);
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const [s, p, o, pr, rs] = await Promise.all([
      sb.from("suppliers").select("id,nombre,comision,punto,activo,created_at").order("created_at"),
      sb.from("supplier_payouts").select("id,supplier_id,monto,nota,created_at").order("created_at", { ascending: false }),
      sb.from("orders").select("id,created_at,status,delivery_status,items").eq("status", "paid").neq("delivery_status", "cancelado").order("created_at", { ascending: false }).limit(500),
      sb.from("products").select("id,supplier_id").not("supplier_id", "is", null),
      sb.rpc("resumen_aliados"),
    ]);
    if (s.error || p.error || o.error || pr.error) {
      console.error(s.error ?? p.error ?? o.error ?? pr.error);
      return setMsg("No se pudo cargar la información de aliados.");
    }
    setSups((s.data ?? []).map((x) => ({ ...(x as Supplier), comision: Number((x as Supplier).comision) })));
    setPagos((p.data ?? []).map((x) => ({ ...(x as Pago), monto: Number((x as Pago).monto) })));
    setOrdenes((o.data ?? []) as Orden[]);
    setProdSup(Object.fromEntries((pr.data ?? []).map((x: { id: string; supplier_id: string }) => [x.id, x.supplier_id])));
    if (!rs.error && Array.isArray(rs.data)) {
      const map: Record<string, ResumenSql> = {};
      for (const r of rs.data as Record<string, unknown>[]) {
        const sid = String(r.supplier_id);
        map[sid] = {
          supplier_id: sid,
          piezas: Number(r.piezas),
          vendido: Number(r.vendido),
          su_parte: Number(r.su_parte),
          pagado: Number(r.pagado),
          saldo: Number(r.saldo),
        };
      }
      setResumenSql(map);
    } else {
      setResumenSql(null);
    }
  }, [sb]);

  useEffect(() => {
    void load();
  }, [load]);

  // Últimas ventas por aliado y respaldo si aún no se aplicó el RPC resumen_aliados (migración 0008).
  const cuentas = useMemo(() => {
    const m = new Map<string, { vendido: number; piezas: number; ultimas: { fecha: string; texto: string; monto: number }[] }>();
    for (const o of ordenes)
      for (const it of o.items) {
        const sid = it.supplier_id ?? prodSup[it.id];
        if (!sid) continue;
        const c = m.get(sid) ?? { vendido: 0, piezas: 0, ultimas: [] };
        c.vendido += it.qty * Number(it.price);
        c.piezas += it.qty;
        if (c.ultimas.length < 8) c.ultimas.push({ fecha: o.created_at, texto: `${it.qty}× ${it.name}`, monto: it.qty * Number(it.price) });
        m.set(sid, c);
      }
    return m;
  }, [ordenes, prodSup]);

  async function guardarComision(s: Supplier, comision: number) {
    if (!Number.isFinite(comision) || comision < 0 || comision > 100) return setMsg("La comisión debe estar entre 0 y 100.");
    const { error } = await sb.from("suppliers").update({ comision }).eq("id", s.id);
    if (error) return setMsg("No se pudo guardar la comisión.");
    setMsg("");
    void load();
  }

  async function toggleActivo(s: Supplier) {
    const { error } = await sb.from("suppliers").update({ activo: !s.activo }).eq("id", s.id);
    if (error) return setMsg("No se pudo cambiar el estado.");
    void load();
  }

  async function registrarPago(s: Supplier, monto: number, nota: string) {
    if (!(monto > 0)) return setMsg("Escribe el monto pagado.");
    const { error } = await sb.from("supplier_payouts").insert({ supplier_id: s.id, monto, nota: nota.trim() || null });
    if (error) return setMsg("No se pudo registrar el pago.");
    setMsg("");
    void load();
  }

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl">Aliados</h2>
        <button type="button" className={btnDark} onClick={() => { setNuevo((v) => !v); setCreado(null); }}>
          {nuevo ? "Cerrar" : "+ Nuevo aliado"}
        </button>
      </div>

      <p className="mb-4 rounded-xl bg-white p-3 text-sm text-brand-gray">
        Tus aliados entran a <strong className="text-brand-black">prismalmesh.com/proveedor</strong> para subir sus
        productos (se publican al instante). Tú cobras la venta y les pagas el precio menos su comisión. Como no facturan,
        una comisión menor a ~30% puede dejarte en pérdida (IVA, ISR y Mercado Pago): revísala en la pestaña Precios.
      </p>

      {msg && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{msg}</p>}

      {nuevo && !creado && <NuevoAliado sb={sb} onCreado={(c) => { setCreado(c); void load(); }} onError={setMsg} />}
      {creado && (
        <div className="mb-4 rounded-xl border border-green-700/30 bg-green-50 p-4 text-sm text-green-900">
          <p className="font-semibold">✅ {creado.nombre} quedó dado de alta</p>
          <p className="mt-2">Pásale estos datos por WhatsApp (en persona de preferencia) y pídele que cambie la contraseña al entrar:</p>
          <p className="mt-2 rounded bg-white p-2 font-mono text-brand-black">
            prismalmesh.com/proveedor
            <br />
            Correo: {creado.email}
            <br />
            Contraseña: {creado.password}
          </p>
          <p className="mt-2 text-xs">Esta contraseña no se vuelve a mostrar.</p>
        </div>
      )}

      {sups === null ? (
        <p className="text-brand-gray">Cargando…</p>
      ) : sups.length === 0 ? (
        <p className="rounded-xl border border-dashed border-brand-black/20 bg-white p-6 text-center text-brand-gray">
          Todavía no tienes aliados. Toca “Nuevo aliado”.
        </p>
      ) : (
        <ul className="space-y-3">
          {sups.map((s) => {
            const c = cuentas.get(s.id) ?? { vendido: 0, piezas: 0, ultimas: [] };
            const sql = resumenSql?.[s.id];
            const vendido = sql ? sql.vendido : c.vendido;
            const piezas = sql ? sql.piezas : c.piezas;
            const suParte = sql ? sql.su_parte : c.vendido * (1 - s.comision / 100);
            const pagado = sql ? sql.pagado : pagos.filter((p) => p.supplier_id === s.id).reduce((n, p) => n + p.monto, 0);
            const saldo = sql ? sql.saldo : Math.round((suParte - pagado) * 100) / 100;
            return (
              <AliadoCard
                key={s.id}
                s={s}
                vendido={vendido}
                piezas={piezas}
                ultimas={c.ultimas}
                suParte={suParte}
                pagado={pagado}
                saldo={saldo}
                pagos={pagos.filter((p) => p.supplier_id === s.id)}
                onComision={(v) => guardarComision(s, v)}
                onToggle={() => toggleActivo(s)}
                onPago={(m, n) => registrarPago(s, m, n)}
              />
            );
          })}
        </ul>
      )}
    </section>
  );
}

function NuevoAliado({
  sb,
  onCreado,
  onError,
}: {
  sb: SupabaseClient;
  onCreado: (c: { email: string; password: string; nombre: string }) => void;
  onError: (m: string) => void;
}) {
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [punto, setPunto] = useState("");
  const [comision, setComision] = useState("30");
  const [busy, setBusy] = useState(false);

  async function crear(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    onError("");
    const { data } = await sb.auth.getSession();
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/crear-aliado`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token ?? ""}` },
        body: JSON.stringify({ nombre, email, punto, comision: Number(comision) }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || !out.password) throw new Error(out.error ?? "No se pudo crear el aliado.");
      onCreado({ email: out.email, password: out.password, nombre });
    } catch (err) {
      onError(err instanceof Error ? err.message : "No se pudo crear el aliado.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={crear} className="mb-4 space-y-3 rounded-xl border border-brand-black/10 bg-white p-4">
      <label className="block text-sm">
        <span className="text-brand-gray">Nombre del negocio</span>
        <input required maxLength={80} value={nombre} onChange={(e) => setNombre(e.target.value)} className={field} />
      </label>
      <label className="block text-sm">
        <span className="text-brand-gray">Correo del dueño (con este entra a /proveedor)</span>
        <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm">
          <span className="text-brand-gray">Punto de recogida que atiende</span>
          <select value={punto} onChange={(e) => setPunto(e.target.value)} className={field}>
            <option value="">Ninguno</option>
            {PUNTOS.filter((p) => p.id !== "san-nicolas").map((p) => (
              <option key={p.id} value={p.id}>{p.lugar}</option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="text-brand-gray">Tu comisión (%)</span>
          <input required type="number" min="0" max="100" step="0.5" value={comision} onChange={(e) => setComision(e.target.value)} className={field} />
        </label>
      </div>
      <button type="submit" disabled={busy} className={`${btnDark} w-full py-3`}>
        {busy ? "Creando…" : "Dar de alta y crear su acceso"}
      </button>
    </form>
  );
}

function AliadoCard({
  s,
  vendido,
  piezas,
  ultimas,
  suParte,
  pagado,
  saldo,
  pagos,
  onComision,
  onToggle,
  onPago,
}: {
  s: Supplier;
  vendido: number;
  piezas: number;
  ultimas: { fecha: string; texto: string; monto: number }[];
  suParte: number;
  pagado: number;
  saldo: number;
  pagos: Pago[];
  onComision: (v: number) => void;
  onToggle: () => void;
  onPago: (monto: number, nota: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [com, setCom] = useState(String(s.comision));
  const [monto, setMonto] = useState("");
  const [nota, setNota] = useState("");
  const tuComision = vendido - suParte;

  return (
    <li className="overflow-hidden rounded-2xl border border-brand-black/10 bg-white">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-start justify-between gap-3 p-4 text-left">
        <div>
          <p className="font-semibold">
            {s.nombre} {!s.activo && <span className="ml-1 rounded bg-brand-black/10 px-1.5 text-xs">Inactivo</span>}
          </p>
          <p className="text-sm text-brand-gray">
            Comisión {s.comision}% · {piezas} piezas vendidas
          </p>
        </div>
        <div className="text-right">
          <p className="font-display text-xl">{formatMXN(saldo)}</p>
          <p className="text-xs text-brand-gray">le debes</p>
        </div>
      </button>
      {open && (
        <div className="space-y-4 border-t border-brand-black/10 p-4 text-sm">
          <ul className="space-y-1">
            <li className="flex justify-between"><span>Vendido de sus productos</span><span>{formatMXN(vendido)}</span></li>
            <li className="flex justify-between"><span>Tu comisión ({s.comision}%)</span><span>{formatMXN(tuComision)}</span></li>
            <li className="flex justify-between"><span>Su parte</span><span>{formatMXN(suParte)}</span></li>
            <li className="flex justify-between"><span>Ya le pagaste</span><span>− {formatMXN(pagado)}</span></li>
            <li className="flex justify-between font-semibold"><span>Le debes</span><span>{formatMXN(saldo)}</span></li>
          </ul>

          {ultimas.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-gray">Últimas ventas</p>
              <ul className="mt-1 divide-y divide-brand-black/10">
                {ultimas.map((u, i) => (
                  <li key={i} className="flex justify-between py-1">
                    <span>{fecha(u.fecha)} · {u.texto}</span>
                    <span>{formatMXN(u.monto)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              onPago(Number(monto), nota);
              setMonto("");
              setNota("");
            }}
            className="rounded-xl bg-brand-black/5 p-3"
          >
            <p className="font-medium">Registrar pago al aliado</p>
            <div className="mt-2 grid grid-cols-[1fr_2fr] gap-2">
              <input type="number" inputMode="decimal" min="0" step="0.01" placeholder="Monto" value={monto} onChange={(e) => setMonto(e.target.value)} className="h-11 rounded-xl border border-brand-black/25 bg-white px-3" />
              <input maxLength={200} placeholder="Nota (ej. transferencia 15/dic)" value={nota} onChange={(e) => setNota(e.target.value)} className="h-11 rounded-xl border border-brand-black/25 bg-white px-3" />
            </div>
            <button type="submit" className={`${btnDark} mt-2`}>Registrar pago</button>
            {pagos.length > 0 && (
              <ul className="mt-2 text-xs text-brand-gray">
                {pagos.slice(0, 5).map((p) => (
                  <li key={p.id}>{fecha(p.created_at)}: {formatMXN(p.monto)}{p.nota ? ` · ${p.nota}` : ""}</li>
                ))}
              </ul>
            )}
          </form>

          <div className="flex flex-wrap items-end gap-2">
            <label className="text-sm">
              <span className="text-brand-gray">Comisión (%)</span>
              <input type="number" min="0" max="100" step="0.5" value={com} onChange={(e) => setCom(e.target.value)} className="mt-1 block h-11 w-28 rounded-xl border border-brand-black/25 bg-white px-3" />
            </label>
            <button type="button" className={btnLine} onClick={() => onComision(Number(com))}>Guardar comisión</button>
            <button type="button" className={btnLine} onClick={onToggle}>{s.activo ? "Desactivar aliado" : "Reactivar aliado"}</button>
          </div>
          <p className="text-xs text-brand-gray">
            Un cambio de comisión se aplica a todas sus ventas en este cálculo. Si la cambias, liquida antes lo pendiente.
            Desactivar le quita el acceso a /proveedor (sus productos siguen como están; ocúltalos en Productos si hace falta).
          </p>
        </div>
      )}
    </li>
  );
}
