"use client";

import { useCallback, useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { formatMXN } from "@/lib/products";
import { btn, btnDark, btnLine, field } from "./AdminApp";

type CouponRow = {
  code: string;
  type: "percent" | "fixed" | "free_shipping";
  value: number;
  min_subtotal: number;
  max_uses: number | null;
  uses: number;
  active: boolean;
  expires_at: string | null;
  description: string;
  created_at: string;
};

export default function CouponsPanel({ sb }: { sb: SupabaseClient }) {
  const [rows, setRows] = useState<CouponRow[] | null>(null);
  const [code, setCode] = useState("");
  const [type, setType] = useState<"percent" | "fixed" | "free_shipping">("percent");
  const [value, setValue] = useState("10");
  const [minSubtotal, setMinSubtotal] = useState("0");
  const [maxUses, setMaxUses] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await sb
      .from("coupons")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) {
      console.error(error);
      setMsg("No se pudieron cargar los cupones.");
      return;
    }
    setRows(
      (data ?? []).map((r: Record<string, unknown>) => ({
        code: String(r.code),
        type: r.type as CouponRow["type"],
        value: Number(r.value),
        min_subtotal: Number(r.min_subtotal),
        max_uses: r.max_uses != null ? Number(r.max_uses) : null,
        uses: Number(r.uses),
        active: Boolean(r.active),
        expires_at: r.expires_at ? String(r.expires_at) : null,
        description: String(r.description ?? ""),
        created_at: String(r.created_at),
      })),
    );
  }, [sb]);

  useEffect(() => {
    void load();
  }, [load]);

  async function createCoupon(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const cleanCode = code.trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,24}$/.test(cleanCode)) {
      return setMsg("El código debe tener entre 3 y 24 caracteres (solo letras, números, - o _).");
    }
    const numVal = type === "free_shipping" ? 0 : Number(value);
    if (type === "percent" && (!Number.isFinite(numVal) || numVal <= 0 || numVal > 80)) {
      return setMsg("El porcentaje debe ser entre 1% y 80%.");
    }
    if (type === "fixed" && (!Number.isFinite(numVal) || numVal <= 0 || numVal > 10000)) {
      return setMsg("El monto fijo debe ser mayor a $0.");
    }
    const minSub = Number(minSubtotal || "0");
    if (!Number.isFinite(minSub) || minSub < 0) {
      return setMsg("La compra mínima debe ser $0 o mayor.");
    }
    const maxU = maxUses.trim() ? Number(maxUses) : null;
    if (maxU !== null && (!Number.isInteger(maxU) || maxU <= 0)) {
      return setMsg("El límite de usos debe ser un entero mayor a 0.");
    }
    const expIso = expiresAt.trim() ? new Date(`${expiresAt}T23:59:59-06:00`).toISOString() : null;

    setBusy(true);
    const { error } = await sb.from("coupons").insert({
      code: cleanCode,
      type,
      value: numVal,
      min_subtotal: minSub,
      max_uses: maxU,
      expires_at: expIso,
      description: description.trim(),
      active: true,
    });
    setBusy(false);
    if (error) {
      console.error(error);
      return setMsg(
        error.code === "23505"
          ? `Ya existe un cupón llamado ${cleanCode}.`
          : "No se pudo crear el cupón. Revisa los datos.",
      );
    }
    setCode("");
    setDescription("");
    setMaxUses("");
    setExpiresAt("");
    void load();
  }

  async function toggleActive(c: CouponRow) {
    setBusy(true);
    const { error } = await sb.from("coupons").update({ active: !c.active }).eq("code", c.code);
    setBusy(false);
    if (error) setMsg("No se pudo actualizar el cupón.");
    else void load();
  }

  async function remove(c: CouponRow) {
    if (!window.confirm(`¿Eliminar el cupón ${c.code}?`)) return;
    setBusy(true);
    const { error } = await sb.from("coupons").delete().eq("code", c.code);
    setBusy(false);
    if (error) setMsg("No se pudo eliminar el cupón.");
    else void load();
  }

  function benefitText(c: CouponRow) {
    if (c.type === "percent") return `${c.value}% de descuento`;
    if (c.type === "fixed") return `${formatMXN(c.value)} de descuento`;
    return "Recogida gratis";
  }

  return (
    <section className="space-y-6">
      <form onSubmit={createCoupon} className="space-y-4 rounded-xl border border-brand-black/15 bg-white p-4">
        <div>
          <h2 className="font-display text-xl">Crear cupón</h2>
          <p className="text-xs text-brand-gray">
            Los cupones se validan en el servidor antes de abrir Mercado Pago y solo descuentan un uso cuando el pago se aprueba.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">
            Código
            <input
              type="text"
              required
              maxLength={24}
              placeholder="Ej. BIENVENIDO10"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className={`${field} uppercase`}
            />
          </label>
          <label className="block text-sm">
            Tipo de descuento
            <select
              value={type}
              onChange={(e) => setType(e.target.value as CouponRow["type"])}
              className={field}
            >
              <option value="percent">Porcentaje (% OFF)</option>
              <option value="fixed">Monto fijo ($ MXN)</option>
              <option value="free_shipping">Recogida gratis</option>
            </select>
          </label>
          {type !== "free_shipping" && (
            <label className="block text-sm">
              {type === "percent" ? "Porcentaje (1 - 80%)" : "Descuento en pesos ($ MXN)"}
              <input
                type="number"
                required
                min={1}
                max={type === "percent" ? 80 : 10000}
                step={type === "percent" ? 1 : 0.01}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className={field}
              />
            </label>
          )}
          <label className="block text-sm">
            Compra mínima ($ MXN)
            <input
              type="number"
              min={0}
              step={1}
              value={minSubtotal}
              onChange={(e) => setMinSubtotal(e.target.value)}
              className={field}
            />
          </label>
          <label className="block text-sm">
            Límite de usos (opcional)
            <input
              type="number"
              min={1}
              step={1}
              placeholder="Sin límite"
              value={maxUses}
              onChange={(e) => setMaxUses(e.target.value)}
              className={field}
            />
          </label>
          <label className="block text-sm">
            Vence el (opcional)
            <input
              type="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className={field}
            />
          </label>
          <label className="block text-sm sm:col-span-2">
            Mensaje al aplicar (opcional)
            <input
              type="text"
              maxLength={80}
              placeholder="Ej. 10% de descuento de bienvenida"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={field}
            />
          </label>
        </div>

        {msg && (
          <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-800">
            {msg}
          </p>
        )}

        <button type="submit" disabled={busy} className={btnDark}>
          {busy ? "Guardando…" : "+ Crear cupón"}
        </button>
      </form>

      <div>
        <h3 className="font-display text-lg">Cupones registrados {rows ? `(${rows.length})` : ""}</h3>
        {rows === null ? (
          <p className="mt-2 text-sm text-brand-gray">Cargando cupones…</p>
        ) : rows.length === 0 ? (
          <p className="mt-2 rounded-xl border border-dashed border-brand-black/20 bg-white p-6 text-center text-sm text-brand-gray">
            Todavía no hay cupones. Crea uno arriba (por ejemplo <strong>BIENVENIDO10</strong>).
          </p>
        ) : (
          <ul className="mt-3 space-y-2.5">
            {rows.map((c) => {
              const expired = Boolean(c.expires_at && new Date(c.expires_at).getTime() <= Date.now());
              const exhausted = c.max_uses !== null && c.uses >= c.max_uses;
              return (
                <li key={c.code} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-black/15 bg-white p-3.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-base font-bold tracking-wider">{c.code}</span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          !c.active || expired || exhausted
                            ? "bg-brand-black/10 text-brand-gray"
                            : "bg-green-100 text-green-800"
                        }`}
                      >
                        {!c.active ? "Pausado" : expired ? "Vencido" : exhausted ? "Agotado" : "Activo"}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-brand-black/80">
                      {benefitText(c)}
                      {c.min_subtotal > 0 ? ` · mínimo ${formatMXN(c.min_subtotal)}` : ""}
                      {" · "}
                      Usos: {c.uses}
                      {c.max_uses !== null ? ` / ${c.max_uses}` : ""}
                    </p>
                    {(c.description || c.expires_at) && (
                      <p className="mt-0.5 text-xs text-brand-gray">
                        {c.description}
                        {c.description && c.expires_at ? " · " : ""}
                        {c.expires_at
                          ? `Vence ${new Date(c.expires_at).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" })}`
                          : ""}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button type="button" disabled={busy} onClick={() => void toggleActive(c)} className={btnLine}>
                      {c.active ? "Pausar" : "Activar"}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void remove(c)}
                      className={`${btn} border border-red-300 text-red-700 hover:bg-red-50`}
                    >
                      Borrar
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
