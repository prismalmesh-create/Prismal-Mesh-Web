"use client";

// App de aliados (/proveedor): cada negocio aliado sube y edita sus productos (se publican al
// instante) y ve sus ventas y lo que Prismal Mesh le debe. Seguridad en la base de datos (RLS):
// un aliado solo ve y cambia sus propios productos, y de los pedidos solo ve sus piezas vendidas,
// sin datos de los clientes (función mis_ventas).

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { CATEGORY_LABEL, formatMXN, type Category } from "@/lib/products";
import { puntoPorId } from "@/lib/puntos";
import { Login, PasswordForm, ProductForm, btnDark, btnLine, getClient, toRow, type Row } from "./AdminApp";

type Supplier = { id: string; nombre: string; comision: number; punto: string | null; activo: boolean };
type Venta = { fecha: string; folio: string; producto: string; cantidad: number; precio: number; punto: string | null; entrega: string };
type Pago = { id: string; monto: number; nota: string | null; created_at: string };

const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });

export default function ProveedorApp() {
  const sb = getClient();
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [sup, setSup] = useState<Supplier | null | undefined>(undefined);
  const [tab, setTab] = useState<"productos" | "ventas">("productos");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  const [ventas, setVentas] = useState<Venta[] | null>(null);
  const [pagos, setPagos] = useState<Pago[] | null>(null);
  const [resumenSql, setResumenSql] = useState<{ vendido: number; tuParte: number; pagado: number; saldo: number; piezas: number } | null>(null);
  const [showPw, setShowPw] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, [sb]);

  const uid = session?.user.id;
  useEffect(() => {
    if (!uid) {
      setSup(undefined);
      return;
    }
    sb.from("suppliers")
      .select("id,nombre,comision,punto,activo")
      .eq("user_id", uid)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) console.error(error);
        setSup(data ? { ...(data as Supplier), comision: Number((data as Supplier).comision) } : null);
      });
  }, [sb, uid]);

  const loadProductos = useCallback(async () => {
    if (!sup) return;
    const { data, error } = await sb.from("products").select("*").eq("supplier_id", sup.id).order("created_at", { ascending: false });
    if (error) return setMsg("No se pudieron cargar tus productos.");
    setRows((data ?? []).map(toRow));
  }, [sb, sup]);

  const loadVentas = useCallback(async () => {
    if (!sup) return;
    const [v, p, r] = await Promise.all([
      sb.rpc("mis_ventas"),
      sb.from("supplier_payouts").select("id,monto,nota,created_at").eq("supplier_id", sup.id).order("created_at", { ascending: false }),
      sb.rpc("mi_resumen_ventas"),
    ]);
    if (v.error || p.error) return setMsg("No se pudieron cargar tus ventas.");
    setVentas(((v.data ?? []) as Venta[]).map((x) => ({ ...x, precio: Number(x.precio), cantidad: Number(x.cantidad) })));
    setPagos(((p.data ?? []) as Pago[]).map((x) => ({ ...x, monto: Number(x.monto) })));
    if (!r.error && Array.isArray(r.data) && r.data[0]) {
      const row = r.data[0] as Record<string, unknown>;
      setResumenSql({
        piezas: Number(row.piezas),
        vendido: Number(row.vendido),
        tuParte: Number(row.tu_parte),
        pagado: Number(row.pagado),
        saldo: Number(row.saldo),
      });
    } else {
      setResumenSql(null);
    }
  }, [sb, sup]);

  useEffect(() => {
    if (sup?.activo) {
      void loadProductos();
      void loadVentas();
    }
  }, [sup, loadProductos, loadVentas]);

  const resumen = useMemo(() => {
    if (resumenSql) return resumenSql;
    if (!ventas || !pagos || !sup) return null;
    const vendido = ventas.reduce((n, v) => n + v.cantidad * v.precio, 0);
    const tuParte = vendido * (1 - sup.comision / 100);
    const pagado = pagos.reduce((n, p) => n + p.monto, 0);
    return { vendido, tuParte, pagado, saldo: Math.round((tuParte - pagado) * 100) / 100, piezas: ventas.reduce((n, v) => n + v.cantidad, 0) };
  }, [resumenSql, ventas, pagos, sup]);

  const shell = (children: React.ReactNode) => (
    <main className="min-h-screen bg-brand-ivory text-brand-black">
      <div className="mx-auto max-w-3xl px-4 py-6">{children}</div>
    </main>
  );

  if (session === undefined) return shell(<p className="text-brand-gray">Cargando…</p>);
  if (!session)
    return shell(<Login sb={sb} titulo="Aliados Prismal Mesh" texto="Entra con el correo y la contraseña que te dio Prismal Mesh para publicar tus productos." />);

  const header = (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-brand-black/15 pb-4">
      <div>
        <h1 className="font-display text-2xl">{sup ? sup.nombre : "Aliados Prismal Mesh"}</h1>
        <p className="text-sm text-brand-gray">{session.user.email}</p>
      </div>
      <div className="flex gap-2">
        <button type="button" className={btnLine} onClick={() => setShowPw((v) => !v)}>
          Contraseña
        </button>
        <button type="button" className={btnLine} onClick={() => sb.auth.signOut()}>
          Salir
        </button>
      </div>
    </div>
  );

  if (sup === undefined) return shell(<>{header}<p className="text-brand-gray">Cargando…</p></>);
  if (!sup || !sup.activo)
    return shell(
      <>
        {header}
        <p role="alert" className="rounded-lg bg-red-50 p-4 text-red-800">
          Esta cuenta no está registrada como aliado activo. Escribe a Prismal Mesh.
        </p>
      </>
    );

  return shell(
    <>
      {header}
      {showPw && <PasswordForm sb={sb} onDone={() => setShowPw(false)} />}
      {msg && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{msg}</p>}

      <div className="mb-5 grid grid-cols-2 gap-1 rounded-full bg-brand-black/5 p-1" role="tablist">
        {(["productos", "ventas"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => {
              setTab(t);
              setEditing(null);
            }}
            className={`h-11 rounded-full text-sm font-semibold ${tab === t ? "bg-brand-black text-brand-ivory" : "text-brand-black/70"}`}
          >
            {t === "productos" ? "Mis productos" : "Mis ventas"}
          </button>
        ))}
      </div>

      {tab === "productos" &&
        (editing ? (
          <ProductForm
            sb={sb}
            initial={editing === "new" ? null : editing}
            nextOrder={1000}
            supplierId={sup.id}
            comision={sup.comision}
            onClose={() => setEditing(null)}
            onSaved={() => {
              setEditing(null);
              void loadProductos();
            }}
          />
        ) : (
          <>
            <div className="mb-3 rounded-xl bg-white p-3 text-sm text-brand-gray">
              Tus productos se publican en prismalmesh.com en cuanto los guardas. Prismal Mesh cobra la venta y te paga tu
              parte: el precio menos <strong className="text-brand-black">{sup.comision}%</strong> de comisión.
            </div>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl">Mis productos {rows ? `(${rows.length})` : ""}</h2>
              <button type="button" className={btnDark} onClick={() => setEditing("new")}>
                + Nuevo producto
              </button>
            </div>
            {rows === null ? (
              <p className="text-brand-gray">Cargando…</p>
            ) : rows.length === 0 ? (
              <p className="rounded-xl border border-dashed border-brand-black/20 bg-white p-6 text-center text-brand-gray">
                Todavía no tienes productos. Toca “Nuevo producto”: la portada debe ser el producto sobre fondo blanco.
              </p>
            ) : (
              <ul className="space-y-3">
                {rows.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 rounded-xl border border-brand-black/10 bg-white p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={r.images[0] ?? "/logo-mark.png"} alt="" className="h-16 w-16 shrink-0 rounded object-contain" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{r.name}</p>
                      <p className="text-sm text-brand-gray">
                        {CATEGORY_LABEL[r.category as Category] ?? r.category} · {formatMXN(r.price)} · {r.stock} pzs
                        {!r.active && " · Oculto"}
                      </p>
                      <p className="text-xs text-brand-gray">Recibes {formatMXN(r.price * (1 - sup.comision / 100))} por pieza</p>
                    </div>
                    <button type="button" className={btnLine} onClick={() => setEditing(r)}>
                      Editar
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        ))}

      {tab === "ventas" && (
        <section>
          {!resumen ? (
            <p className="text-brand-gray">Cargando…</p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { t: "Vendido (precio al cliente)", v: formatMXN(resumen.vendido) },
                  { t: `Tu parte (menos ${sup.comision}%)`, v: formatMXN(resumen.tuParte) },
                  { t: "Ya te pagamos", v: formatMXN(resumen.pagado) },
                  { t: "Prismal Mesh te debe", v: formatMXN(resumen.saldo) },
                ].map((k) => (
                  <div key={k.t} className="rounded-xl border border-brand-black/10 bg-white p-3">
                    <p className="font-display text-2xl">{k.v}</p>
                    <p className="text-xs text-brand-gray">{k.t}</p>
                  </div>
                ))}
              </div>

              <h3 className="mt-6 font-display text-lg">Piezas vendidas ({resumen.piezas})</h3>
              {ventas!.length === 0 ? (
                <p className="mt-2 text-sm text-brand-gray">Aún no hay ventas pagadas de tus productos.</p>
              ) : (
                <ul className="mt-2 divide-y divide-brand-black/10 rounded-xl border border-brand-black/10 bg-white text-sm">
                  {ventas!.map((v, i) => (
                    <li key={`${v.folio}-${i}`} className="flex justify-between gap-3 p-3">
                      <span>
                        <strong>{v.cantidad}×</strong> {v.producto}
                        <span className="block text-xs text-brand-gray">
                          #{v.folio} · {fecha(v.fecha)}
                          {v.punto ? ` · recoge en ${puntoPorId(v.punto)?.lugar ?? v.punto}` : ""}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        {formatMXN(v.cantidad * v.precio)}
                        <span className="block text-xs text-brand-gray">tú: {formatMXN(v.cantidad * v.precio * (1 - sup.comision / 100))}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              <h3 className="mt-6 font-display text-lg">Pagos recibidos</h3>
              {pagos!.length === 0 ? (
                <p className="mt-2 text-sm text-brand-gray">Todavía no hay pagos registrados.</p>
              ) : (
                <ul className="mt-2 divide-y divide-brand-black/10 rounded-xl border border-brand-black/10 bg-white text-sm">
                  {pagos!.map((p) => (
                    <li key={p.id} className="flex justify-between gap-3 p-3">
                      <span>
                        {fecha(p.created_at)}
                        {p.nota && <span className="block text-xs text-brand-gray">{p.nota}</span>}
                      </span>
                      <span className="font-medium">{formatMXN(p.monto)}</span>
                    </li>
                  ))}
                </ul>
              )}
              <button type="button" onClick={() => void loadVentas()} className={`${btnLine} mt-4`}>
                ↻ Actualizar
              </button>
            </>
          )}
        </section>
      )}
    </>
  );
}
