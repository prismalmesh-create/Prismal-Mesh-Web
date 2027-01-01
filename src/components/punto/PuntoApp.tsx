"use client";

// Portal de mostrador para puntos de recolección (/punto/).
// Aislado por RLS y RPCs SECURITY DEFINER: la encargada solo ve su propio punto,
// sin precios, sin datos privados del cliente, y requiere QR del cliente o PIN secreto de 4 dígitos
// para confirmar cualquier entrega.

import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { formatMXN } from "@/lib/products";
import { puntoPorId } from "@/lib/puntos";
import { parsePickupCode } from "@/lib/qr";
import { Login, PasswordForm, btnDark, btnLine, field, getClient } from "@/components/admin/AdminApp";
import QrScanner from "./QrScanner";

type ResumenPunto = {
  punto: string;
  nombre: string;
  tarifa: number;
  listos: number;
  entregados_mes: number;
  entregados_total: number;
  ganado: number;
  pagado: number;
  saldo: number;
};

type PuntoOrder = {
  folio: string;
  customer_name: string;
  delivery_status: string;
  created_at: string;
  delivered_at: string | null;
  pieces_count: number;
};

type LookupResult = {
  found: boolean;
  folio: string | null;
  customer_name: string | null;
  delivery_status: string | null;
  delivered_at: string | null;
  pieces_count: number;
  pin_verified: boolean;
  message: string;
  rawCode: string;
};

const fecha = (iso: string) =>
  new Date(iso).toLocaleString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function statusLabel(s: string) {
  switch (s) {
    case "en_punto":
      return { text: "En mostrador", cls: "bg-emerald-100 text-emerald-900" };
    case "en_camino":
      return { text: "En camino al local", cls: "bg-indigo-100 text-indigo-900" };
    case "preparando":
      return { text: "Preparando en almacén", cls: "bg-sky-100 text-sky-900" };
    case "entregado":
      return { text: "Entregado", cls: "bg-green-100 text-green-900" };
    default:
      return { text: s, cls: "bg-brand-black/10 text-brand-gray" };
  }
}

export default function PuntoApp() {
  const sb = getClient();
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [resumen, setResumen] = useState<ResumenPunto | null | undefined>(undefined);
  const [orders, setOrders] = useState<PuntoOrder[] | null>(null);
  const [showPw, setShowPw] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [codeInput, setCodeInput] = useState("");
  const [pinInput, setPinInput] = useState("");
  const [lookup, setLookup] = useState<LookupResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [okMsg, setOkMsg] = useState("");

  useEffect(() => {
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, [sb]);

  const loadData = useCallback(async () => {
    const [rRes, oRes] = await Promise.all([sb.rpc("mi_resumen_punto"), sb.rpc("pedidos_de_mi_punto")]);
    if (rRes.error) {
      console.error("mi_resumen_punto", rRes.error);
      setResumen(null);
      return;
    }
    const rRow = Array.isArray(rRes.data) && rRes.data[0] ? (rRes.data[0] as Record<string, unknown>) : null;
    if (!rRow) {
      setResumen(null);
      return;
    }
    setResumen({
      punto: String(rRow.punto),
      nombre: String(rRow.nombre),
      tarifa: Number(rRow.tarifa),
      listos: Number(rRow.listos),
      entregados_mes: Number(rRow.entregados_mes),
      entregados_total: Number(rRow.entregados_total),
      ganado: Number(rRow.ganado),
      pagado: Number(rRow.pagado),
      saldo: Number(rRow.saldo),
    });
    if (!oRes.error && Array.isArray(oRes.data)) {
      setOrders(
        (oRes.data as Record<string, unknown>[]).map((x) => ({
          folio: String(x.folio),
          customer_name: String(x.customer_name ?? ""),
          delivery_status: String(x.delivery_status),
          created_at: String(x.created_at),
          delivered_at: x.delivered_at ? String(x.delivered_at) : null,
          pieces_count: Number(x.pieces_count ?? 0),
        })),
      );
    }
  }, [sb]);

  const uid = session?.user.id;
  useEffect(() => {
    if (!uid) {
      setResumen(undefined);
      setOrders(null);
      return;
    }
    void loadData();
  }, [uid, loadData]);

  async function buscar(raw: string) {
    setMsg("");
    setOkMsg("");
    setLookup(null);
    const parsed = parsePickupCode(raw);
    if (!parsed) {
      setMsg("Código o folio inválido. Escribe los 6 caracteres (ej. A7F3C2) o escanea el QR del cliente.");
      return;
    }
    setBusy(true);
    const { data, error } = await sb.rpc("buscar_pedido_en_punto", { p_code: raw.trim() });
    setBusy(false);
    if (error || !Array.isArray(data) || !data[0]) {
      console.error("buscar_pedido_en_punto", error);
      setMsg("No se pudo consultar el pedido. Revisa tu conexión.");
      return;
    }
    const row = data[0] as Record<string, unknown>;
    if (!row.found) {
      setMsg(String(row.message || "Pedido no encontrado en este punto."));
      return;
    }
    setLookup({
      found: true,
      folio: row.folio ? String(row.folio) : parsed.folio,
      customer_name: row.customer_name ? String(row.customer_name) : "",
      delivery_status: row.delivery_status ? String(row.delivery_status) : "",
      delivered_at: row.delivered_at ? String(row.delivered_at) : null,
      pieces_count: Number(row.pieces_count ?? 0),
      pin_verified: Boolean(row.pin_verified),
      message: String(row.message ?? ""),
      rawCode: raw.trim(),
    });
    setCodeInput(parsed.folio);
    setPinInput(parsed.pin);
  }

  async function confirmarEntrega(e: React.FormEvent) {
    e.preventDefault();
    if (!lookup?.folio) return;
    const cleanPin = pinInput.replace(/\D/g, "");
    if (!lookup.pin_verified && cleanPin.length !== 4) {
      setMsg("Pide al cliente su PIN secreto de 4 dígitos (aparece en prismalmesh.com/pedidos/).");
      return;
    }
    setBusy(true);
    setMsg("");
    const { data, error } = await sb.rpc("entregar_en_punto", {
      p_code: lookup.pin_verified ? lookup.rawCode : lookup.folio,
      p_pin: cleanPin,
    });
    setBusy(false);
    if (error || !Array.isArray(data) || !data[0]) {
      console.error("entregar_en_punto", error);
      setMsg("No se pudo confirmar la entrega. Inténtalo de nuevo.");
      return;
    }
    const res = data[0] as Record<string, unknown>;
    if (!res.ok) {
      setMsg(String(res.message || "PIN incorrecto."));
      return;
    }
    setOkMsg(`✅ Pedido #${res.folio} entregado a ${res.customer_name}. ¡Comisión registrada!`);
    setLookup(null);
    setCodeInput("");
    setPinInput("");
    void loadData();
  }

  const shell = (children: React.ReactNode) => (
    <main className="min-h-screen bg-brand-ivory text-brand-black">
      <div className="mx-auto max-w-2xl px-4 py-6">{children}</div>
    </main>
  );

  if (session === undefined) return shell(<p className="text-brand-gray">Cargando…</p>);
  if (!session) {
    return shell(
      <Login
        sb={sb}
        titulo="Mostrador Prismal Mesh"
        texto="Inicia sesión con el correo y contraseña de tu punto de recolección para entregar paquetes."
      />,
    );
  }

  const pt = resumen ? puntoPorId(resumen.punto) : undefined;
  const header = (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-brand-black/15 pb-4">
      <div>
        <h1 className="font-display text-2xl">
          {pt?.negocio ? `${pt.negocio} · ${pt.lugar}` : resumen ? resumen.nombre : "Mostrador Prismal Mesh"}
        </h1>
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

  if (resumen === undefined) return shell(<>{header}<p className="text-brand-gray">Cargando datos del punto…</p></>);
  if (!resumen) {
    return shell(
      <>
        {header}
        <p role="alert" className="rounded-lg bg-red-50 p-4 text-red-800">
          Esta cuenta no está asignada a un punto de recolección activo. Contacta a Prismal Mesh.
        </p>
      </>,
    );
  }

  const pendientes = (orders ?? []).filter((o) => o.delivery_status !== "entregado");
  const entregados = (orders ?? []).filter((o) => o.delivery_status === "entregado");

  return shell(
    <>
      {header}
      {showPw && <PasswordForm sb={sb} onDone={() => setShowPw(false)} />}

      {/* Resumen del punto y comisión */}
      <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-xl border border-brand-black/10 bg-white p-3">
          <p className="font-display text-2xl">{resumen.listos}</p>
          <p className="text-xs text-brand-gray">Por entregar</p>
        </div>
        <div className="rounded-xl border border-brand-black/10 bg-white p-3">
          <p className="font-display text-2xl">{resumen.entregados_mes}</p>
          <p className="text-xs text-brand-gray">Entregados mes</p>
        </div>
        <div className="rounded-xl border border-brand-black/10 bg-white p-3">
          <p className="font-display text-2xl">{formatMXN(resumen.ganado)}</p>
          <p className="text-xs text-brand-gray">Ganado ({formatMXN(resumen.tarifa)}/paq.)</p>
        </div>
        <div className="rounded-xl border border-brand-black/10 bg-white p-3">
          <p className="font-display text-2xl text-green-800">{formatMXN(resumen.saldo)}</p>
          <p className="text-xs text-brand-gray">Saldo por cobrar</p>
        </div>
      </div>

      {/* Buscador + Escáner QR */}
      <section className="rounded-2xl border border-brand-black/15 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl">Entregar un paquete</h2>
            <p className="text-xs text-brand-gray">
              Todos los pedidos ya vienen pagados en línea — <strong>no cobrar al cliente</strong>.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setScanning((v) => !v);
              setMsg("");
            }}
            className={btnDark}
          >
            {scanning ? "Cerrar cámara" : "📷 Escanear QR"}
          </button>
        </div>

        {scanning && (
          <div className="mt-4">
            <QrScanner
              onScan={(val) => {
                setScanning(false);
                void buscar(val);
              }}
              onClose={() => setScanning(false)}
            />
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void buscar(codeInput);
          }}
          className="mt-4 flex gap-2"
        >
          <input
            type="text"
            maxLength={40}
            placeholder="O escribe el folio (ej. A7F3C2)"
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
            className={`${field} mt-0 flex-1 rounded-xl uppercase`}
          />
          <button type="submit" disabled={busy || !codeInput.trim()} className={`${btnLine} shrink-0 rounded-xl`}>
            {busy ? "…" : "Buscar"}
          </button>
        </form>

        {msg && (
          <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">
            {msg}
          </p>
        )}
        {okMsg && (
          <p role="status" className="mt-3 rounded-xl bg-green-50 p-3 text-sm font-medium text-green-900">
            {okMsg}
          </p>
        )}

        {lookup?.found && (
          <form onSubmit={confirmarEntrega} className="mt-4 rounded-xl border-2 border-brand-goldDark bg-brand-gold/10 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-mono text-2xl font-bold">#{lookup.folio}</p>
                <p className="text-base font-semibold">{lookup.customer_name}</p>
                <p className="text-xs text-brand-gray">
                  Contenido: {lookup.pieces_count} {lookup.pieces_count === 1 ? "pieza" : "piezas"} · Pagado en línea (NO cobrar)
                </p>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusLabel(lookup.delivery_status ?? "").cls}`}>
                {statusLabel(lookup.delivery_status ?? "").text}
              </span>
            </div>

            {lookup.delivery_status === "entregado" ? (
              <p className="mt-3 rounded-lg bg-green-100 p-2.5 text-sm text-green-900">
                Este paquete ya fue entregado{lookup.delivered_at ? ` el ${fecha(lookup.delivered_at)}` : ""}.
              </p>
            ) : (
              <>
                {lookup.pin_verified ? (
                  <p className="mt-3 rounded-lg bg-green-100 p-2.5 text-xs font-semibold text-green-900">
                    ✓ PIN verificado automáticamente por el código QR del cliente.
                  </p>
                ) : (
                  <div className="mt-3">
                    <label className="block text-xs font-semibold text-brand-black/80">
                      PIN secreto de 4 dígitos (se lo dicta el cliente de prismalmesh.com/pedidos/)
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="\d{4}"
                        maxLength={4}
                        required
                        placeholder="Ej. 4829"
                        value={pinInput}
                        onChange={(e) => setPinInput(e.target.value.replace(/\D/g, "").slice(0, 4))}
                        className={`${field} mt-1 rounded-xl font-mono text-xl tracking-[0.25em]`}
                      />
                    </label>
                  </div>
                )}

                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="submit" disabled={busy} className={`${btnDark} flex-1 py-3 text-base`}>
                    {busy ? "Confirmando…" : "✓ Confirmar entrega"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLookup(null);
                      setPinInput("");
                      setMsg("");
                    }}
                    className={btnLine}
                  >
                    Cancelar
                  </button>
                </div>
              </>
            )}
          </form>
        )}
      </section>

      {/* Paquetes en espera */}
      <section className="mt-6">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg">Paquetes pendientes en este punto ({pendientes.length})</h3>
          <button type="button" onClick={() => void loadData()} className="text-xs font-semibold underline underline-offset-2">
            ↻ Actualizar
          </button>
        </div>
        {pendientes.length === 0 ? (
          <p className="mt-2 rounded-xl border border-dashed border-brand-black/20 bg-white p-5 text-center text-sm text-brand-gray">
            No hay paquetes pendientes por recoger en este punto.
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {pendientes.map((o) => {
              const st = statusLabel(o.delivery_status);
              return (
                <li key={o.folio} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-black/10 bg-white p-3">
                  <div>
                    <p className="font-semibold">
                      <span className="font-mono">#{o.folio}</span> · {o.customer_name}
                    </p>
                    <p className="text-xs text-brand-gray">
                      {o.pieces_count} {o.pieces_count === 1 ? "pieza" : "piezas"} · {fecha(o.created_at)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${st.cls}`}>{st.text}</span>
                    <button
                      type="button"
                      onClick={() => void buscar(o.folio)}
                      className="rounded-full border border-brand-black/25 px-3 py-1.5 text-xs font-semibold hover:border-brand-black"
                    >
                      Entregar
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Entregados recientes */}
      {entregados.length > 0 && (
        <section className="mt-6">
          <h3 className="font-display text-lg">Entregados recientes ({entregados.length})</h3>
          <ul className="mt-2 divide-y divide-brand-black/10 rounded-xl border border-brand-black/10 bg-white text-sm">
            {entregados.slice(0, 20).map((o) => (
              <li key={o.folio} className="flex items-center justify-between gap-2 p-3">
                <span>
                  <strong className="font-mono">#{o.folio}</strong> · {o.customer_name}
                  <span className="block text-xs text-brand-gray">
                    Entregado {o.delivered_at ? fecha(o.delivered_at) : fecha(o.created_at)}
                  </span>
                </span>
                <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-900">
                  +{formatMXN(resumen.tarifa)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>,
  );
}
