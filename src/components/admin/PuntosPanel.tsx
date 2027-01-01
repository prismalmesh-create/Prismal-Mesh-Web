"use client";

// Pestaña "Puntos" en /admin:
// 1. Corte automático de comisiones por punto de recolección (paquetes entregados × tarifa).
// 2. Registro de pagos realizados al local (pickup_payouts).
// 3. Alta y gestión de cuentas de mostrador (/punto/) vía Edge Function crear-encargado.

import { useCallback, useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/config";
import { formatMXN } from "@/lib/products";
import { PUNTOS, puntoPorId } from "@/lib/puntos";
import { btnDark, btnLine, field } from "./AdminApp";

type ResumenRow = {
  punto: string;
  tarifa: number;
  por_entregar: number;
  entregados: number;
  ganado: number;
  pagado: number;
  saldo: number;
};

type StaffRow = {
  id: string;
  nombre: string;
  punto: string;
  tarifa: number;
  activo: boolean;
  created_at: string;
};

type PayoutRow = {
  id: string;
  punto: string;
  monto: number;
  nota: string;
  created_at: string;
};

type CreatedCreds = {
  email: string;
  password: string;
  punto: string;
  tarifa: number;
  url: string;
};

const fecha = (iso: string) =>
  new Date(iso).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });

export default function PuntosPanel({ sb }: { sb: SupabaseClient }) {
  const [resumen, setResumen] = useState<ResumenRow[] | null>(null);
  const [staff, setStaff] = useState<StaffRow[] | null>(null);
  const [payouts, setPayouts] = useState<PayoutRow[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  // Form nueva cuenta de mostrador
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [punto, setPunto] = useState("tepeaca");
  const [tarifa, setTarifa] = useState("10");
  const [created, setCreated] = useState<CreatedCreds | null>(null);
  const [copied, setCopied] = useState(false);

  // Form registrar pago a un punto
  const [payPunto, setPayPunto] = useState("tepeaca");
  const [payMonto, setPayMonto] = useState("");
  const [payNota, setPayNota] = useState("");

  const load = useCallback(async () => {
    const [r, s, p] = await Promise.all([
      sb.rpc("resumen_puntos"),
      sb.from("pickup_staff").select("id,nombre,punto,tarifa,activo,created_at").order("created_at", { ascending: false }),
      sb.from("pickup_payouts").select("id,punto,monto,nota,created_at").order("created_at", { ascending: false }).limit(30),
    ]);
    if (!r.error && Array.isArray(r.data)) {
      setResumen(
        (r.data as Record<string, unknown>[]).map((x) => ({
          punto: String(x.punto),
          tarifa: Number(x.tarifa),
          por_entregar: Number(x.por_entregar),
          entregados: Number(x.entregados),
          ganado: Number(x.ganado),
          pagado: Number(x.pagado),
          saldo: Number(x.saldo),
        })),
      );
    } else if (r.error) {
      console.error(r.error);
      setMsg("No se pudo cargar el corte de puntos.");
    }
    if (!s.error && Array.isArray(s.data)) {
      setStaff(
        (s.data as Record<string, unknown>[]).map((x) => ({
          id: String(x.id),
          nombre: String(x.nombre),
          punto: String(x.punto),
          tarifa: Number(x.tarifa),
          activo: Boolean(x.activo),
          created_at: String(x.created_at),
        })),
      );
    }
    if (!p.error && Array.isArray(p.data)) {
      setPayouts(
        (p.data as Record<string, unknown>[]).map((x) => ({
          id: String(x.id),
          punto: String(x.punto),
          monto: Number(x.monto),
          nota: String(x.nota ?? ""),
          created_at: String(x.created_at),
        })),
      );
    }
  }, [sb]);

  useEffect(() => {
    void load();
  }, [load]);

  async function crearCuenta(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setCreated(null);
    setBusy(true);
    try {
      const { data: ses } = await sb.auth.getSession();
      const token = ses.session?.access_token;
      if (!token) {
        setMsg("Tu sesión expiró. Vuelve a iniciar sesión.");
        return;
      }
      const res = await fetch(`${SUPABASE_URL}/functions/v1/crear-encargado`, {
        method: "POST",
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          nombre: nombre.trim(),
          email: email.trim().toLowerCase(),
          punto,
          tarifa: Number(tarifa),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg(String(data.error || "No se pudo crear la cuenta."));
        return;
      }
      setCreated(data as CreatedCreds);
      setNombre("");
      setEmail("");
      void load();
    } catch {
      setMsg("Error de conexión al crear la cuenta.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleStaff(s: StaffRow) {
    setBusy(true);
    const { error } = await sb.from("pickup_staff").update({ activo: !s.activo }).eq("id", s.id);
    setBusy(false);
    if (error) setMsg("No se pudo cambiar el estado.");
    else void load();
  }

  async function updateTarifa(s: StaffRow) {
    const val = window.prompt(`Nueva cuota por paquete entregado para ${s.nombre} (MXN):`, String(s.tarifa));
    if (val === null) return;
    const num = Number(val);
    if (!Number.isFinite(num) || num < 0 || num > 200) return setMsg("La cuota debe estar entre $0 y $200.");
    setBusy(true);
    const { error } = await sb.from("pickup_staff").update({ tarifa: num }).eq("id", s.id);
    setBusy(false);
    if (error) setMsg("No se pudo actualizar la cuota.");
    else void load();
  }

  async function registrarPago(e: React.FormEvent) {
    e.preventDefault();
    const monto = Number(payMonto);
    if (!Number.isFinite(monto) || monto <= 0) return setMsg("Escribe un monto válido mayor a $0.");
    setBusy(true);
    setMsg("");
    const { error } = await sb.from("pickup_payouts").insert({
      punto: payPunto,
      monto,
      nota: payNota.trim(),
    });
    setBusy(false);
    if (error) setMsg("No se pudo registrar el pago.");
    else {
      setPayMonto("");
      setPayNota("");
      void load();
    }
  }

  const labelPunto = (id: string) => {
    const pt = puntoPorId(id);
    return pt ? (pt.negocio ? `${pt.lugar} · ${pt.negocio}` : pt.lugar) : id;
  };

  async function copiarCreds(c: CreatedCreds) {
    const txt = [
      `Acceso al mostrador Prismal Mesh (${labelPunto(c.punto)})`,
      `Enlace: ${c.url}`,
      `Correo: ${c.email}`,
      `Contraseña temporal: ${c.password}`,
      `Cuota acordada: ${formatMXN(c.tarifa)} por paquete entregado.`,
      `(Puedes cambiar tu contraseña en el botón "Contraseña" al entrar).`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(txt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      /* ignorar */
    }
  }

  return (
    <section className="space-y-6">
      {msg && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {msg}
        </p>
      )}

      {/* 1) Corte de comisiones por punto */}
      <div>
        <h2 className="font-display text-xl">Corte de comisiones por punto</h2>
        <p className="mt-1 text-xs text-brand-gray">
          Solo cuentan los pedidos pagados confirmados como <strong>Entregado</strong> (validados con QR/PIN del cliente).
        </p>
        {!resumen ? (
          <p className="mt-3 text-sm text-brand-gray">Cargando corte…</p>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {resumen.map((r) => {
              const pt = puntoPorId(r.punto);
              return (
                <div key={r.punto} className="rounded-xl border border-brand-black/15 bg-white p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">{labelPunto(r.punto)}</p>
                      <p className="text-xs text-brand-gray">
                        {pt?.activo ? "Activo" : "Pendiente"} · Tarifa: {formatMXN(r.tarifa)}/paquete
                      </p>
                    </div>
                    <span className="rounded-full bg-brand-gold/25 px-2.5 py-0.5 text-xs font-semibold">
                      {r.por_entregar} en proceso
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 border-t border-brand-black/10 pt-3 text-center">
                    <div>
                      <p className="font-display text-xl">{r.entregados}</p>
                      <p className="text-[0.6875rem] text-brand-gray">Entregados</p>
                    </div>
                    <div>
                      <p className="font-display text-xl">{formatMXN(r.ganado)}</p>
                      <p className="text-[0.6875rem] text-brand-gray">Comisión</p>
                    </div>
                    <div>
                      <p className={`font-display text-xl ${r.saldo > 0 ? "text-amber-800" : "text-green-800"}`}>
                        {formatMXN(r.saldo)}
                      </p>
                      <p className="text-[0.6875rem] text-brand-gray">Por pagar</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 2) Dar de alta cuenta de mostrador (/punto/) */}
      <form onSubmit={crearCuenta} className="space-y-4 rounded-xl border border-brand-black/15 bg-white p-4">
        <div>
          <h3 className="font-display text-lg">Crear acceso de mostrador (/punto/)</h3>
          <p className="text-xs text-brand-gray">
            La encargada entra a <strong>prismalmesh.com/punto/</strong> con su correo y contraseña. Solo ve los paquetes de su local (sin precios ni ventas) y confirma entregas escaneando el QR o pidiendo el PIN de 4 dígitos.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">
            Nombre de la encargada / local
            <input
              type="text"
              required
              maxLength={80}
              placeholder="Ej. Encargada Galacticat"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className={field}
            />
          </label>
          <label className="block text-sm">
            Correo de acceso
            <input
              type="email"
              required
              maxLength={120}
              placeholder="correo@ejemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={field}
            />
          </label>
          <label className="block text-sm">
            Punto asignado
            <select value={punto} onChange={(e) => setPunto(e.target.value)} className={field}>
              {PUNTOS.map((pt) => (
                <option key={pt.id} value={pt.id}>
                  {pt.lugar} {pt.negocio ? `· ${pt.negocio}` : "(pendiente)"}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Cuota por paquete entregado (MXN)
            <input
              type="number"
              required
              min={0}
              max={200}
              step={1}
              value={tarifa}
              onChange={(e) => setTarifa(e.target.value)}
              className={field}
            />
          </label>
        </div>

        <button type="submit" disabled={busy} className={btnDark}>
          {busy ? "Creando cuenta…" : "+ Crear usuario y contraseña"}
        </button>

        {created && (
          <div className="rounded-xl border border-green-700/30 bg-green-50 p-4 text-sm text-green-950">
            <p className="font-semibold">✅ Cuenta creada (guárdala ahora — la contraseña no se vuelve a mostrar):</p>
            <ul className="mt-2 space-y-1 font-mono text-xs">
              <li>Enlace: {created.url}</li>
              <li>Correo: {created.email}</li>
              <li>Contraseña: {created.password}</li>
              <li>Tarifa: {formatMXN(created.tarifa)} / paquete</li>
            </ul>
            <button type="button" onClick={() => void copiarCreds(created)} className={`${btnDark} mt-3`}>
              {copied ? "✓ Copiado para WhatsApp" : "Copiar mensaje con acceso"}
            </button>
          </div>
        )}
      </form>

      {/* 3) Cuentas de mostrador existentes */}
      {staff && staff.length > 0 && (
        <div>
          <h3 className="font-display text-lg">Cuentas de mostrador ({staff.length})</h3>
          <ul className="mt-2 space-y-2">
            {staff.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-black/15 bg-white p-3">
                <div>
                  <p className="font-medium">
                    {s.nombre}{" "}
                    <span className={`ml-1 rounded-full px-2 py-0.5 text-xs font-semibold ${s.activo ? "bg-green-100 text-green-800" : "bg-brand-black/10 text-brand-gray"}`}>
                      {s.activo ? "Activa" : "Desactivada"}
                    </span>
                  </p>
                  <p className="text-xs text-brand-gray">
                    {labelPunto(s.punto)} · {formatMXN(s.tarifa)}/paquete · Alta: {fecha(s.created_at)}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button type="button" disabled={busy} onClick={() => void updateTarifa(s)} className={btnLine}>
                    Cambiar cuota
                  </button>
                  <button type="button" disabled={busy} onClick={() => void toggleStaff(s)} className={btnLine}>
                    {s.activo ? "Desactivar" : "Reactivar"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 4) Registrar pago de corte a un punto */}
      <form onSubmit={registrarPago} className="space-y-3 rounded-xl border border-brand-black/15 bg-white p-4">
        <h3 className="font-display text-lg">Registrar pago de comisiones a un punto</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block text-sm">
            Punto
            <select value={payPunto} onChange={(e) => setPayPunto(e.target.value)} className={field}>
              {PUNTOS.filter((p) => p.id !== "san-nicolas").map((pt) => (
                <option key={pt.id} value={pt.id}>
                  {pt.lugar} {pt.negocio ? `· ${pt.negocio}` : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Monto pagado (MXN)
            <input
              type="number"
              required
              min={1}
              step="0.01"
              placeholder="Ej. 120"
              value={payMonto}
              onChange={(e) => setPayMonto(e.target.value)}
              className={field}
            />
          </label>
          <label className="block text-sm">
            Nota (opcional)
            <input
              type="text"
              maxLength={120}
              placeholder="Ej. Corte semana 1 efectivo"
              value={payNota}
              onChange={(e) => setPayNota(e.target.value)}
              className={field}
            />
          </label>
        </div>
        <button type="submit" disabled={busy} className={btnDark}>
          Registrar pago
        </button>

        {payouts.length > 0 && (
          <ul className="mt-3 divide-y divide-brand-black/10 border-t border-brand-black/10 pt-2 text-sm">
            {payouts.map((p) => (
              <li key={p.id} className="flex justify-between gap-2 py-2">
                <span>
                  <strong>{labelPunto(p.punto)}</strong>
                  {p.nota ? ` · ${p.nota}` : ""}
                  <span className="block text-xs text-brand-gray">{fecha(p.created_at)}</span>
                </span>
                <span className="font-semibold text-green-800">{formatMXN(p.monto)}</span>
              </li>
            ))}
          </ul>
        )}
      </form>
    </section>
  );
}
