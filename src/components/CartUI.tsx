"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useCart } from "./CartProvider";
import { useCatalog } from "./CatalogProvider";
import type { Product } from "@/lib/products";
import { FREE_SHIPPING_FROM, MAX_QTY, formatMXN, shippingFor } from "@/lib/products";
import { ESTADO } from "@/lib/zona";
import { PICKUP } from "@/lib/site";
import AddressFields from "./AddressFields";
import { IconCart, IconCheck, IconClose, IconMinus, IconPlus, IconTrash } from "./Icons";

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
  delivery: "domicilio" | "recoger";
};

const EMPTY: Customer = { name: "", email: "", phone: "", street: "", neighborhood: "", zip: "", city: "", state: ESTADO, notes: "", delivery: "domicilio" };

type FieldDef = {
  key: keyof Customer;
  label: string;
  type?: string;
  autoComplete?: string;
  pattern?: string;
  inputMode?: "numeric" | "tel" | "email" | "text";
  required?: boolean;
  hint?: string;
};

// Antes de la dirección (estado, municipio, código postal y colonia van en AddressFields).
const TOP: FieldDef[] = [
  { key: "name", label: "Nombre completo", autoComplete: "name" },
  { key: "email", label: "Correo electrónico", type: "email", autoComplete: "email", inputMode: "email", hint: "Ahí te llega la confirmación de tu compra." },
  { key: "phone", label: "Teléfono (10 dígitos)", type: "tel", autoComplete: "tel-national", pattern: "[0-9]{10}", inputMode: "numeric", hint: "Para avisarte cuando vayamos en camino." },
  { key: "street", label: "Calle y número", autoComplete: "address-line1" },
];
const BOTTOM: FieldDef[] = [
  { key: "notes", label: "Referencias de entrega (opcional)", required: false, hint: "Ej.: portón negro, junto a la tienda." },
];

// Botón del carrito para la barra superior (computadora y tableta).
export function CartButton() {
  const { count, setOpen } = useCart();
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-label={`Abrir carrito, ${count} ${count === 1 ? "producto" : "productos"}`}
      className="relative flex h-11 items-center gap-2 rounded-full border border-brand-gold/50 px-3 text-sm lg:px-4 transition-colors hover:border-brand-goldLight hover:text-brand-goldLight"
    >
      <IconCart className="h-5 w-5" />
      <span className="hidden lg:inline">Carrito</span>
      {count > 0 && (
        <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-brand-gold px-1.5 text-xs font-semibold text-brand-black">
          {count}
        </span>
      )}
    </button>
  );
}

// Aviso breve "Agregado al carrito" con acceso directo al carrito.
export function AddedToast() {
  const { added, dismissAdded, setOpen, open, count, total } = useCart();

  useEffect(() => {
    if (!added) return;
    const t = setTimeout(dismissAdded, 4000);
    return () => clearTimeout(t);
  }, [added, dismissAdded]);

  if (!added || open) return null;
  const falta = FREE_SHIPPING_FROM - total;

  return (
    <div
      key={added.key}
      role="status"
      className="toast-in fixed inset-x-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-md rounded-2xl border border-brand-gold/40 bg-[#1b1b1f]/95 p-3 shadow-2xl backdrop-blur md:bottom-6 md:right-6 md:left-auto md:mx-0 md:w-96"
    >
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white">
          {added.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={added.image} alt="" className="h-full w-full object-contain p-1" />
          ) : (
            <IconCheck className="h-6 w-6 text-brand-goldDark" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-brand-goldLight">
            <IconCheck className="h-4 w-4" /> Agregado al carrito
          </p>
          <p className="truncate text-sm text-brand-ivory/80">{added.name}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            dismissAdded();
            setOpen(true);
          }}
          className="h-11 shrink-0 rounded-full bg-brand-gold px-4 text-sm font-semibold text-brand-black"
        >
          Ver ({count})
        </button>
      </div>
      {falta > 0 && (
        <p className="mt-2 border-t border-brand-gold/20 pt-2 text-xs text-brand-ivory/75">
          Te faltan <strong className="text-brand-goldLight">{formatMXN(falta)}</strong> para el envío gratis.
        </p>
      )}
    </div>
  );
}

// Venta cruzada: si falta poco para el envío gratis, sugiere lo que mejor completa la diferencia.
// Primero los productos que alcanzan el mínimo con el menor precio; luego los más baratos.
function CompletaEnvio({ total }: { total: number }) {
  const { items, add } = useCart();
  const { products } = useCatalog();
  const falta = FREE_SHIPPING_FROM - total;
  if (falta <= 0) return null;
  const enCarrito = new Set(items.map((i) => i.product.id));
  const candidatos = products.filter((p) => p.stock > 0 && !enCarrito.has(p.id));
  const alcanzan = candidatos.filter((p) => p.price >= falta).sort((a, b) => a.price - b.price);
  const resto = candidatos.filter((p) => p.price < falta).sort((a, b) => b.price - a.price);
  const sugeridos: Product[] = [...alcanzan, ...resto].slice(0, 2);
  if (sugeridos.length === 0) return null;
  return (
    <div className="mt-4">
      <p className="text-sm font-semibold">Completa tu envío gratis</p>
      <ul className="mt-2 space-y-2">
        {sugeridos.map((p) => (
          <li key={p.id} className="flex items-center gap-3 rounded-xl border border-brand-black/10 bg-white p-2">
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.images[0] ?? "/logo-mark.png"} alt="" className="h-full w-full object-contain p-1" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm leading-snug">{p.name}</p>
              <p className="text-sm font-semibold">
                {formatMXN(p.price)}
                {p.price >= falta && <span className="ml-1.5 text-xs font-medium text-green-800">✓ envío gratis</span>}
              </p>
            </div>
            <button
              type="button"
              onClick={() => add(p.id)}
              aria-label={`Agregar ${p.name}`}
              className="flex h-11 shrink-0 items-center gap-1 rounded-full bg-brand-black px-4 text-sm font-medium text-brand-ivory"
            >
              <IconPlus className="h-4 w-4" /> Agregar
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function FreeShippingBar({ total }: { total: number }) {
  const pct = Math.min(100, Math.round((total / FREE_SHIPPING_FROM) * 100));
  const done = total >= FREE_SHIPPING_FROM;
  return (
    <div className="rounded-xl bg-brand-black/5 p-3">
      <p className="text-sm">
        {done ? (
          <span className="font-semibold text-green-800">🎉 ¡Tu envío es gratis!</span>
        ) : (
          <>
            Agrega <strong>{formatMXN(FREE_SHIPPING_FROM - total)}</strong> más y tu envío es <strong>gratis</strong>.
            <span className="mt-0.5 block text-xs text-brand-gray">O recoge gratis en nuestro mostrador de {PICKUP.zona}.</span>
          </>
        )}
      </p>
      <div
        className="mt-2 h-2 overflow-hidden rounded-full bg-brand-black/10"
        role="progressbar"
        aria-label="Avance hacia el envío gratis"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div className={`h-full rounded-full transition-all duration-500 ${done ? "bg-green-700" : "bg-brand-gold"}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function CartDrawer() {
  const { items, total, count, open, setOpen, setQty } = useCart();
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [error, setError] = useState("");
  const [customer, setCustomer] = useState<Customer>(EMPTY);
  const [step, setStep] = useState<"cart" | "datos">("cart");
  const closeRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, setOpen]);

  useEffect(() => {
    if (!open) setStep("cart");
  }, [open]);

  useEffect(() => {
    if (items.length === 0) setStep("cart");
  }, [items.length]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [step]);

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
      setError("No pudimos conectar con el servidor de pagos. Revisa tu internet e inténtalo de nuevo.");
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

  const pickup = customer.delivery === "recoger";
  const envio = pickup ? 0 : shippingFor(total);

  const renderField = (f: FieldDef) => (
    <label key={f.key} className="col-span-2 block text-sm">
      <span className="font-medium text-brand-black/80">{f.label}</span>
      <input
        type={f.type ?? "text"}
        required={f.required ?? true}
        pattern={f.pattern}
        inputMode={f.inputMode}
        autoComplete={f.autoComplete}
        value={customer[f.key]}
        onChange={(e) => setCustomer((c) => ({ ...c, [f.key]: e.target.value }))}
        className="field mt-1"
      />
      {f.hint && <span className="mt-1 block text-xs text-brand-gray">{f.hint}</span>}
    </label>
  );

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Carrito de compras">
      <div className="fade-in absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
      <aside className="drawer-in relative flex h-full w-full max-w-md flex-col bg-brand-ivory text-brand-black shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-brand-black/10 px-5 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))]">
          <div>
            <h2 className="font-display text-2xl">{step === "cart" ? "Tu carrito" : "Datos de entrega"}</h2>
            <p className="text-xs text-brand-gray">
              {step === "cart"
                ? `${count} ${count === 1 ? "producto" : "productos"}`
                : "Paso 2 de 2 · después pagas en Mercado Pago"}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Cerrar carrito"
            className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-brand-black/5"
          >
            <IconClose />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-brand-gold/15 text-brand-goldDark">
              <IconCart className="h-10 w-10" />
            </div>
            <p className="mt-5 font-display text-2xl">Tu carrito está vacío</p>
            <p className="mt-2 text-brand-gray">Explora la tienda y agrega lo que te guste.</p>
            <Link
              href="/tienda/"
              onClick={() => setOpen(false)}
              className="mt-6 flex h-12 items-center rounded-full bg-brand-black px-8 font-medium text-brand-ivory"
            >
              Ir a la tienda
            </Link>
          </div>
        ) : (
          <form onSubmit={checkout} className="flex min-h-0 flex-1 flex-col">
            <div ref={scrollRef} className="flex-1 overflow-y-auto overscroll-contain px-5">
              {step === "cart" ? (
                <>
                  <ul className="divide-y divide-brand-black/10">
                    {items.map(({ product, qty }) => {
                      const max = Math.min(MAX_QTY, product.stock);
                      return (
                        <li key={product.id} className="flex gap-3 py-4">
                          <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-brand-black/10 bg-white">
                            {product.images[0] ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={product.images[0]} alt="" className="h-full w-full object-contain p-1.5" />
                            ) : (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src="/logo-mark.png" alt="" className="h-full w-full object-contain p-4 opacity-70" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 font-medium leading-snug">{product.name}</p>
                            <p className="mt-0.5 text-sm text-brand-gray">{formatMXN(product.price)} c/u</p>
                            <div className="mt-2 flex items-center justify-between gap-2">
                              <div className="flex items-center rounded-full border border-brand-black/20">
                                <button
                                  type="button"
                                  aria-label={`Quitar una unidad de ${product.name}`}
                                  onClick={() => setQty(product.id, qty - 1)}
                                  className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-brand-black/5"
                                >
                                  {qty === 1 ? <IconTrash /> : <IconMinus />}
                                </button>
                                <span aria-live="polite" className="w-7 text-center font-semibold">{qty}</span>
                                <button
                                  type="button"
                                  aria-label={`Agregar una unidad de ${product.name}`}
                                  disabled={qty >= max}
                                  onClick={() => setQty(product.id, qty + 1)}
                                  className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-brand-black/5 disabled:opacity-30"
                                >
                                  <IconPlus />
                                </button>
                              </div>
                              <span className="font-semibold">{formatMXN(product.price * qty)}</span>
                            </div>
                            {qty >= max && <p className="mt-1 text-xs text-brand-gray">Máximo disponible: {max}</p>}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="pb-5">
                    <FreeShippingBar total={total} />
                    <CompletaEnvio total={total} />
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      className="mt-3 h-11 w-full text-sm font-medium underline underline-offset-4"
                    >
                      Seguir comprando
                    </button>
                  </div>
                </>
              ) : (
                CHECKOUT_URL && (
                  <fieldset className="grid grid-cols-2 gap-x-3 gap-y-4 pb-6 pt-4">
                    <legend className="sr-only">Datos de contacto y envío</legend>
                    <div className="col-span-2" role="radiogroup" aria-label="¿Cómo quieres recibir tu pedido?">
                      <p className="text-sm font-medium text-brand-black/80">¿Cómo quieres recibir tu pedido?</p>
                      <div className="mt-2 grid gap-2">
                        {(
                          [
                            {
                              id: "domicilio",
                              title: "Envío a domicilio",
                              sub: shippingFor(total) === 0 ? "Gratis en tu compra" : `${formatMXN(shippingFor(total))} · gratis desde ${formatMXN(FREE_SHIPPING_FROM)}`,
                            },
                            { id: "recoger", title: "Recoger en mostrador", sub: `Gratis · ${PICKUP.zona}` },
                          ] as const
                        ).map((o) => {
                          const on = customer.delivery === o.id;
                          return (
                            <button
                              key={o.id}
                              type="button"
                              role="radio"
                              aria-checked={on}
                              onClick={() => setCustomer((c) => ({ ...c, delivery: o.id }))}
                              className={`flex min-h-14 items-center gap-3 rounded-xl border px-4 py-2 text-left transition-colors ${
                                on ? "border-brand-goldDark bg-brand-gold/15" : "border-brand-black/20 bg-white"
                              }`}
                            >
                              <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-brand-goldDark" : "border-brand-black/30"}`}>
                                {on && <span className="h-2.5 w-2.5 rounded-full bg-brand-goldDark" />}
                              </span>
                              <span>
                                <span className="block font-medium">{o.title}</span>
                                <span className="block text-xs text-brand-gray">{o.sub}</span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    {pickup && (
                      <div className="col-span-2 rounded-xl bg-brand-black/5 p-3 text-sm">
                        <p className="font-medium">Horario del mostrador</p>
                        <ul className="mt-1 text-brand-gray">
                          {PICKUP.horario.map((h) => (
                            <li key={h.dias}>{h.dias}: {h.horas}</li>
                          ))}
                          {PICKUP.nota && <li>{PICKUP.nota}</li>}
                        </ul>
                        <p className="mt-2 text-xs text-brand-gray">Te avisamos por WhatsApp cuando esté listo y te mandamos la ubicación exacta.</p>
                      </div>
                    )}
                    {TOP.filter((f) => !(pickup && f.key === "street")).map(renderField)}
                    {!pickup && (
                      <>
                        <AddressFields value={customer} onChange={(patch) => setCustomer((c) => ({ ...c, ...patch }))} />
                        {BOTTOM.map(renderField)}
                      </>
                    )}
                  </fieldset>
                )
              )}
            </div>

            <div className="border-t border-brand-black/10 bg-brand-ivory px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4 shadow-[0_-8px_24px_-12px_rgba(0,0,0,0.25)]">
              <div className="space-y-1 text-sm text-brand-gray">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatMXN(total)}</span>
                </div>
                <div className="flex justify-between">
                  <span>{pickup ? "Recoger en mostrador" : "Envío"}</span>
                  <span className={envio === 0 ? "font-semibold text-green-800" : ""}>{envio === 0 ? "Gratis" : formatMXN(envio)}</span>
                </div>
              </div>
              <div className="mt-1 flex justify-between font-display text-2xl">
                <span>Total</span>
                <span>{formatMXN(total + envio)}</span>
              </div>

              {!CHECKOUT_URL ? (
                <p className="mt-3 rounded-xl bg-brand-black/5 p-3 text-sm text-brand-gray">
                  Los pagos todavía no están activos. Escríbenos para hacer tu pedido.
                </p>
              ) : step === "cart" ? (
                <button
                  type="button"
                  onClick={() => setStep("datos")}
                  className="mt-3 h-14 w-full rounded-full bg-brand-black text-lg font-medium text-brand-ivory transition-colors hover:bg-brand-goldDark"
                >
                  Continuar
                </button>
              ) : (
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setStep("cart")}
                    className="h-14 shrink-0 rounded-full border border-brand-black/25 px-5 font-medium"
                  >
                    Atrás
                  </button>
                  <button
                    type="submit"
                    disabled={status === "loading"}
                    className="h-14 flex-1 rounded-full bg-brand-black text-lg font-medium text-brand-ivory transition-colors hover:bg-brand-goldDark disabled:opacity-60"
                  >
                    {status === "loading" ? "Abriendo el pago…" : "Pagar con Mercado Pago"}
                  </button>
                </div>
              )}
              {step === "datos" && (
                <p className="mt-2 text-center text-xs text-brand-gray">
                  Pago seguro: tarjeta, transferencia o efectivo. Al continuar aceptas nuestro{" "}
                  <Link href="/privacidad/" onClick={() => setOpen(false)} className="underline underline-offset-2">
                    aviso de privacidad
                  </Link>
                  .
                </p>
              )}
              {status === "error" && (
                <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>
              )}
            </div>
          </form>
        )}
      </aside>
    </div>
  );
}
