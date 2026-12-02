"use client";

import { useEffect, useRef, useState } from "react";
import { useCart } from "./CartProvider";
import { MAX_QTY, SHIPPING_NOTE, formatMXN } from "@/lib/products";
import { MX_STATES } from "@/lib/mx";

const CHECKOUT_URL = process.env.NEXT_PUBLIC_CHECKOUT_URL;

type Customer = {
  name: string;
  email: string;
  phone: string;
  street: string;
  neighborhood: string;
  zip: string;
  city: string;
  state: string;
  notes: string;
};

const EMPTY: Customer = { name: "", email: "", phone: "", street: "", neighborhood: "", zip: "", city: "", state: "", notes: "" };

const FIELDS: {
  key: keyof Customer;
  label: string;
  type?: string;
  autoComplete?: string;
  pattern?: string;
  inputMode?: "numeric" | "tel" | "email" | "text";
  required?: boolean;
  full?: boolean;
  options?: readonly string[];
}[] = [
  { key: "name", label: "Nombre completo", autoComplete: "name", full: true },
  { key: "email", label: "Correo electrónico", type: "email", autoComplete: "email", inputMode: "email", full: true },
  { key: "phone", label: "Teléfono (10 dígitos)", type: "tel", autoComplete: "tel-national", pattern: "[0-9]{10}", inputMode: "numeric" },
  { key: "zip", label: "Código postal", autoComplete: "postal-code", pattern: "[0-9]{5}", inputMode: "numeric" },
  { key: "street", label: "Calle y número", autoComplete: "address-line1", full: true },
  { key: "neighborhood", label: "Colonia", autoComplete: "address-line2", full: true },
  { key: "city", label: "Ciudad o municipio", autoComplete: "address-level2" },
  { key: "state", label: "Estado", autoComplete: "address-level1", options: MX_STATES },
  { key: "notes", label: "Referencias de entrega (opcional)", required: false, full: true },
];

export function CartButton() {
  const { count, setOpen } = useCart();
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className="rounded-sm border border-brand-gold/50 px-4 py-2 text-sm transition-colors hover:border-brand-goldLight hover:text-brand-goldLight"
    >
      Carrito ({count})
    </button>
  );
}

export function CartDrawer() {
  const { items, total, open, setOpen, setQty } = useCart();
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [error, setError] = useState("");
  const [customer, setCustomer] = useState<Customer>(EMPTY);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  async function checkout(e: React.FormEvent) {
    e.preventDefault();
    if (!CHECKOUT_URL) return;
    setStatus("loading");
    setError("");
    let res: Response;
    try {
      res = await fetch(CHECKOUT_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((i) => ({ id: i.product.id, qty: i.qty })),
          customer,
        }),
      });
    } catch (err) {
      // Error de red, URL incorrecta o bloqueo CORS: el detalle sale en la consola (F12).
      console.error("Pago: no se pudo conectar con", CHECKOUT_URL, err);
      setError("No pudimos conectar con el servidor de pagos. Inténtalo de nuevo en un momento.");
      setStatus("error");
      return;
    }

    let data: { url?: string; error?: string } = {};
    try {
      data = await res.json();
    } catch {
      console.error("Pago: la respuesta no es JSON. Código", res.status);
    }

    if (!res.ok || !data.url) {
      console.error("Pago: el servidor respondió", res.status, data);
      setError(
        res.status === 400 && data.error
          ? data.error
          : `No pudimos abrir el pago (código ${res.status}). Inténtalo de nuevo.`
      );
      setStatus("error");
      return;
    }
    window.location.href = data.url;
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Carrito de compras">
      <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
      <aside className="relative flex h-full w-full max-w-md flex-col bg-brand-ivory text-brand-black shadow-2xl">
        <div className="flex items-center justify-between border-b border-brand-black/15 px-6 py-5">
          <h2 className="font-display text-2xl">Tu carrito</h2>
          <button ref={closeRef} type="button" onClick={() => setOpen(false)} className="text-sm underline underline-offset-4">
            Cerrar
          </button>
        </div>

        {items.length === 0 ? (
          <p className="px-6 py-10 text-brand-gray">Tu carrito está vacío. Agrega un producto para empezar.</p>
        ) : (
          <form onSubmit={checkout} className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 overflow-y-auto px-6">
              <ul className="divide-y divide-brand-black/15">
                {items.map(({ product, qty }) => (
                  <li key={product.id} className="py-4">
                    <div className="flex justify-between gap-4">
                      <span className="font-display text-lg">{product.name}</span>
                      <span>{formatMXN(product.price * qty)}</span>
                    </div>
                    <div className="mt-3 flex items-center gap-3 text-sm">
                      <button type="button" aria-label={`Quitar una unidad de ${product.name}`} onClick={() => setQty(product.id, qty - 1)} className="h-8 w-8 border border-brand-black/30">−</button>
                      <span aria-live="polite" className="w-6 text-center">{qty}</span>
                      <button type="button" aria-label={`Agregar una unidad de ${product.name}`} disabled={qty >= MAX_QTY} onClick={() => setQty(product.id, qty + 1)} className="h-8 w-8 border border-brand-black/30 disabled:opacity-40">+</button>
                      <button type="button" onClick={() => setQty(product.id, 0)} className="ml-auto underline underline-offset-4">Quitar</button>
                    </div>
                  </li>
                ))}
              </ul>

              {CHECKOUT_URL && (
                <fieldset className="mt-4 grid grid-cols-2 gap-x-3 gap-y-3 border-t border-brand-black/15 pb-6 pt-5">
                  <legend className="mb-3 font-display text-lg">Datos de contacto y envío</legend>
                  {FIELDS.map((f) => (
                    <label key={f.key} className={`block text-sm ${f.full ? "col-span-2" : ""}`}>
                      <span className="text-brand-gray">{f.label}</span>
                      {f.options ? (
                        <select
                          required={f.required ?? true}
                          autoComplete={f.autoComplete}
                          value={customer[f.key]}
                          onChange={(e) => setCustomer({ ...customer, [f.key]: e.target.value })}
                          className="mt-1 w-full border border-brand-black/30 bg-white px-3 py-2 text-base"
                        >
                          <option value="">Selecciona</option>
                          {f.options.map((o) => (
                            <option key={o} value={o}>{o}</option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type={f.type ?? "text"}
                          required={f.required ?? true}
                          pattern={f.pattern}
                          inputMode={f.inputMode}
                          autoComplete={f.autoComplete}
                          value={customer[f.key]}
                          onChange={(e) => setCustomer({ ...customer, [f.key]: e.target.value })}
                          className="mt-1 w-full border border-brand-black/30 bg-white px-3 py-2 text-base"
                        />
                      )}
                    </label>
                  ))}
                </fieldset>
              )}
            </div>

            <div className="border-t border-brand-black/15 px-6 py-5">
              <div className="flex justify-between font-display text-xl">
                <span>Total</span>
                <span>{formatMXN(total)}</span>
              </div>
              <p className="mt-1 text-sm text-brand-gray">{SHIPPING_NOTE}</p>
              {CHECKOUT_URL ? (
                <button
                  type="submit"
                  disabled={status === "loading"}
                  className="mt-4 w-full bg-brand-black px-6 py-3 font-medium text-brand-ivory transition-colors hover:bg-brand-goldDark disabled:opacity-60"
                >
                  {status === "loading" ? "Abriendo el pago…" : "Pagar con Mercado Pago"}
                </button>
              ) : (
                <p className="mt-4 bg-brand-black/5 p-3 text-sm text-brand-gray">
                  Los pagos todavía no están activos. Escríbenos para hacer tu pedido.
                </p>
              )}
              {status === "error" && (
                <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>
              )}
            </div>
          </form>
        )}
      </aside>
    </div>
  );
}
