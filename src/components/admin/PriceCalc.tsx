"use client";

// Calculadora de precio para productos en consignación (o propios).
// Calcula a cuánto vender para que, después de IVA, ISR, Mercado Pago y lo que se le paga
// al proveedor, quede la ganancia deseada. También desglosa un precio que tú propongas.
// Es una estimación para decidir: confirma tasas y régimen con tu contador.

import { useMemo, useState } from "react";
import { formatMXN } from "@/lib/products";

type Params = {
  proveedor: number; // lo que le pagas al proveedor por pieza
  ganancia: number; // lo que quieres ganar por pieza
  facturaProveedor: boolean; // ¿el proveedor te da factura con IVA?
  cobraIVA: boolean; // ¿tus ventas llevan IVA?
  isr: number; // % de ISR sobre la venta sin IVA
  mpPct: number; // % de Mercado Pago
  mpFijo: number; // cargo fijo de Mercado Pago por venta
};

const IVA = 0.16;

function desglose(precio: number, p: Params) {
  const base = p.cobraIVA ? precio / (1 + IVA) : precio;
  const ivaVenta = precio - base;
  const ivaAcred = p.facturaProveedor ? p.proveedor - p.proveedor / (1 + IVA) : 0;
  const iva = Math.max(0, ivaVenta - ivaAcred);
  const isr = (base * p.isr) / 100;
  // Mercado Pago cobra % + fijo, más IVA sobre su comisión (se toma como costo completo).
  const mp = (precio * (p.mpPct / 100) + p.mpFijo) * (1 + IVA);
  const ganancia = precio - iva - isr - mp - p.proveedor;
  return { precio, iva, isr, mp, proveedor: p.proveedor, ganancia, margen: precio > 0 ? (ganancia / precio) * 100 : 0 };
}

function precioSugerido(p: Params) {
  const div = p.cobraIVA ? 1 + IVA : 1;
  const ivaAcred = p.facturaProveedor && p.cobraIVA ? p.proveedor - p.proveedor / (1 + IVA) : 0;
  const k = (1 - p.isr / 100) / div - (p.mpPct / 100) * (1 + IVA);
  if (k <= 0) return NaN;
  const exacto = (p.ganancia + p.proveedor + p.mpFijo * (1 + IVA) - ivaAcred) / k;
  // Redondea hacia arriba a un precio que termine en 9 ($139, $149, $199…).
  return Math.ceil((exacto + 1) / 10) * 10 - 1;
}

function Num({
  label,
  value,
  onChange,
  prefix,
  suffix,
  hint,
  step = 1,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  prefix?: string;
  suffix?: string;
  hint?: string;
  step?: number;
}) {
  return (
    <label className="block text-sm">
      <span className="font-medium">{label}</span>
      <span className="mt-1 flex h-12 items-center rounded-xl border border-brand-black/25 bg-white px-3 focus-within:border-brand-goldDark">
        {prefix && <span className="mr-1 text-brand-gray">{prefix}</span>}
        <input
          type="number"
          inputMode="decimal"
          min={0}
          step={step}
          value={Number.isFinite(value) ? value : ""}
          onChange={(e) => onChange(e.target.value === "" ? 0 : Number(e.target.value))}
          className="h-full min-w-0 flex-1 bg-transparent text-base outline-none"
        />
        {suffix && <span className="ml-1 text-brand-gray">{suffix}</span>}
      </span>
      {hint && <span className="mt-1 block text-xs text-brand-gray">{hint}</span>}
    </label>
  );
}

function Toggle({ label, on, onChange, hint }: { label: string; on: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <div className="text-sm">
      <span className="font-medium">{label}</span>
      <div className="mt-1 grid grid-cols-2 gap-1 rounded-full bg-brand-black/5 p-1">
        {[
          { v: true, t: "Sí" },
          { v: false, t: "No" },
        ].map((o) => (
          <button
            key={o.t}
            type="button"
            aria-pressed={on === o.v}
            onClick={() => onChange(o.v)}
            className={`h-10 rounded-full font-medium ${on === o.v ? "bg-brand-black text-brand-ivory" : ""}`}
          >
            {o.t}
          </button>
        ))}
      </div>
      {hint && <span className="mt-1 block text-xs text-brand-gray">{hint}</span>}
    </div>
  );
}

function Tabla({ d, titulo }: { d: ReturnType<typeof desglose>; titulo: string }) {
  const filas = [
    { t: "Precio de venta", v: d.precio, fuerte: true },
    { t: "IVA que pagas al SAT", v: -d.iva },
    { t: "ISR", v: -d.isr },
    { t: "Mercado Pago (con IVA)", v: -d.mp },
    { t: "Pago al proveedor", v: -d.proveedor },
  ];
  const pierde = d.ganancia < 0;
  return (
    <section className="rounded-2xl border border-brand-black/10 bg-white p-4">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-brand-gray">{titulo}</h3>
      <ul className="mt-2 divide-y divide-brand-black/10 text-sm">
        {filas.map((f) => (
          <li key={f.t} className={`flex justify-between py-1.5 ${f.fuerte ? "font-semibold" : ""}`}>
            <span>{f.t}</span>
            <span>{f.v < 0 ? `− ${formatMXN(-f.v)}` : formatMXN(f.v)}</span>
          </li>
        ))}
        <li className={`flex justify-between py-2 font-display text-xl ${pierde ? "text-red-700" : "text-green-800"}`}>
          <span>{pierde ? "Pierdes" : "Te queda"}</span>
          <span>
            {formatMXN(d.ganancia)} <span className="text-sm">({d.margen.toFixed(0)}%)</span>
          </span>
        </li>
      </ul>
    </section>
  );
}

export default function PriceCalc() {
  const [p, setP] = useState<Params>({
    proveedor: 80,
    ganancia: 25,
    facturaProveedor: false,
    cobraIVA: true,
    isr: 2.5,
    mpPct: 3.19,
    mpFijo: 4,
  });
  const [propuesto, setPropuesto] = useState(0);
  const set = <K extends keyof Params>(k: K) => (v: Params[K]) => setP((x) => ({ ...x, [k]: v }));

  const sugerido = useMemo(() => precioSugerido(p), [p]);
  const dSug = useMemo(() => desglose(sugerido, p), [sugerido, p]);
  const dProp = useMemo(() => (propuesto > 0 ? desglose(propuesto, p) : null), [propuesto, p]);

  return (
    <section>
      <h2 className="font-display text-xl">Calculadora de precio</h2>
      <p className="mt-1 text-sm text-brand-gray">
        Para productos en consignación: escribe lo que le pagas al negocio por pieza y lo que quieres ganar; te dice a
        cuánto venderlo.
      </p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Num label="Le pagas al proveedor por pieza" prefix="$" value={p.proveedor} onChange={set("proveedor")} />
        <Num label="Quieres ganar por pieza" prefix="$" value={p.ganancia} onChange={set("ganancia")} />
        <Toggle
          label="¿El proveedor te da factura?"
          on={p.facturaProveedor}
          onChange={set("facturaProveedor")}
          hint="Si no factura, no puedes restar el IVA de lo que le pagas."
        />
        <Toggle label="¿Tus ventas llevan IVA (16%)?" on={p.cobraIVA} onChange={set("cobraIVA")} />
      </div>

      <details className="mt-4 rounded-xl border border-brand-black/10 bg-white p-3 text-sm">
        <summary className="cursor-pointer font-medium">Impuestos y comisión (avanzado)</summary>
        <div className="mt-3 grid gap-4 sm:grid-cols-3">
          <Num
            label="ISR sobre la venta"
            suffix="%"
            step={0.1}
            value={p.isr}
            onChange={set("isr")}
            hint="2.5% = retención de plataformas para venta de bienes. Confirma con tu contador cómo declarar las ventas de tu propia página."
          />
          <Num label="Mercado Pago" suffix="%" step={0.01} value={p.mpPct} onChange={set("mpPct")} hint="Dinero en 7 días (3.19%). Al instante es 3.49%; en 30 días, 2.95%." />
          <Num label="Cargo fijo Mercado Pago" prefix="$" step={0.5} value={p.mpFijo} onChange={set("mpFijo")} />
        </div>
      </details>

      <div className="mt-4 rounded-2xl bg-brand-black p-4 text-brand-ivory">
        <p className="text-sm text-brand-ivory/75">Precio de venta sugerido</p>
        <p className="font-display text-4xl text-brand-goldLight">{Number.isFinite(sugerido) ? formatMXN(sugerido) : "—"}</p>
        <p className="mt-1 text-xs text-brand-ivory/70">Redondeado hacia arriba a un precio que termina en 9.</p>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {Number.isFinite(sugerido) && <Tabla d={dSug} titulo="Con el precio sugerido" />}
        <div className="space-y-3">
          <Num label="¿Y si lo vendo en…?" prefix="$" value={propuesto} onChange={setPropuesto} hint="Escribe otro precio para ver cuánto te queda." />
          {dProp && <Tabla d={dProp} titulo={`Vendiendo en ${formatMXN(propuesto)}`} />}
        </div>
      </div>

      <p className="mt-4 text-xs leading-relaxed text-brand-gray">
        Estimación para decidir precios, no un cálculo fiscal oficial. No incluye el costo del punto de recogida ni el
        empaque. La comisión de Mercado Pago se toma completa con su IVA (si te la facturan, podrías acreditar ese IVA y
        ganar un poco más).
      </p>
    </section>
  );
}
