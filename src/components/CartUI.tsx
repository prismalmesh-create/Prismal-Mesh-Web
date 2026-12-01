"use client";

import { useEffect, useRef, useState } from "react";
import { useCart } from "./CartProvider";
import { MAX_QTY, formatMXN } from "@/lib/products";

const CHECKOUT_URL = process.env.NEXT_PUBLIC_CHECKOUT_URL;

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
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  async function checkout() {
    if (!CHECKOUT_URL) return;
    setStatus("loading");
    try {
      const res = await fetch(CHECKOUT_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: items.map((i) => ({ id: i.product.id, qty: i.qty })) }),
      });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error ?? "checkout");
      window.location.href = data.url;
    } catch {
      setStatus("error");
    }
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
          <>
            <ul className="flex-1 divide-y divide-brand-black/15 overflow-y-auto px-6">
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

            <div className="border-t border-brand-black/15 px-6 py-5">
              <div className="flex justify-between font-display text-xl">
                <span>Total</span>
                <span>{formatMXN(total)}</span>
              </div>
              <p className="mt-1 text-sm text-brand-gray">El envío se calcula al pagar.</p>
              {CHECKOUT_URL ? (
                <button
                  type="button"
                  onClick={checkout}
                  disabled={status === "loading"}
                  className="mt-4 w-full bg-brand-black px-6 py-3 font-medium text-brand-ivory transition-colors hover:bg-brand-goldDark disabled:opacity-60"
                >
                  {status === "loading" ? "Abriendo el pago…" : "Pagar"}
                </button>
              ) : (
                <p className="mt-4 bg-brand-black/5 p-3 text-sm text-brand-gray">
                  Los pagos todavía no están activos. Escríbenos para hacer tu pedido.
                </p>
              )}
              {status === "error" && (
                <p role="alert" className="mt-3 text-sm text-red-700">
                  No pudimos abrir el pago. Revisa tu conexión e inténtalo de nuevo.
                </p>
              )}
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
