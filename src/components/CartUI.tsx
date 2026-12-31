"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useCart } from "./CartProvider";
import { useCatalog } from "./CatalogProvider";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/config";
import type { Product } from "@/lib/products";
import { FREE_SHIPPING_FROM, MAX_QTY, formatMXN } from "@/lib/products";
import { costoPunto, costoTexto, hayCostoRecogida, puntoPorId, puntosActivos } from "@/lib/puntos";
import { openCheckoutUrl } from "@/lib/native";
import { clearCustomerProfile, loadSavedCustomer, saveCustomerProfile } from "@/lib/customerProfile";
import { saveOrderRef } from "@/lib/myOrders";
import { isValidMxPhone, normalizeMxPhone } from "@/lib/text";
import { IconCart, IconCheck, IconClose, IconMinus, IconPlus, IconTrash } from "./Icons";

const CHECKOUT_URL = process.env.NEXT_PUBLIC_CHECKOUT_URL;

type Customer = {
  name: string;
  email: string;
  phone: string;
  punto: string; // id del punto de recogida (src/lib/puntos.ts)
};

const EMPTY: Customer = { name: "", email: "", phone: "", punto: puntosActivos.length === 1 ? puntosActivos[0].id : "" };

type FieldDef = {
  key: keyof Customer;
  label: string;
  type?: string;
  autoComplete?: string;
  maxLength?: number;
  inputMode?: "numeric" | "tel" | "email" | "text";
  required?: boolean;
  hint?: string;
};

const TOP: FieldDef[] = [
  { key: "name", label: "Nombre completo", autoComplete: "name", maxLength: 100 },
  {
    key: "email",
    label: "Correo electrónico",
    type: "email",
    autoComplete: "email",
    inputMode: "email",
    maxLength: 120,
    hint: "Para identificar tu compra y tu comprobante de Mercado Pago.",
  },
  {
    key: "phone",
    label: "Teléfono (10 dígitos)",
    type: "tel",
    autoComplete: "tel",
    inputMode: "tel",
    maxLength: 24,
    hint: "Te avisamos por WhatsApp cuando tu pedido esté listo para recoger.",
  },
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
  const falta = hayCostoRecogida ? FREE_SHIPPING_FROM - total : 0;

  return (
    <div
      key={added.key}
      role="status"
      className="toast-in fixed inset-x-3 bottom-[calc(8.75rem+var(--safe-area-inset-bottom,env(safe-area-inset-bottom,0px)))] z-40 mx-auto max-w-md rounded-2xl border border-brand-gold/40 bg-[#1b1b1f]/95 p-3 shadow-2xl backdrop-blur md:bottom-6 md:right-6 md:left-auto md:mx-0 md:w-96"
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
          Te faltan <strong className="text-brand-goldLight">{formatMXN(falta)}</strong> para recoger gratis en cualquier punto.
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
  if (!hayCostoRecogida || falta <= 0) return null;
  const enCarrito = new Set(items.map((i) => i.product.id));
  const candidatos = products.filter((p) => p.stock > 0 && !enCarrito.has(p.id));
  const alcanzan = candidatos.filter((p) => p.price >= falta).sort((a, b) => a.price - b.price);
  const resto = candidatos.filter((p) => p.price < falta).sort((a, b) => b.price - a.price);
  const sugeridos: Product[] = [...alcanzan, ...resto].slice(0, 2);
  if (sugeridos.length === 0) return null;
  return (
    <div className="mt-4">
      <p className="text-sm font-semibold">Completa para recoger gratis</p>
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
                {p.price >= falta && <span className="ml-1.5 text-xs font-medium text-green-800">✓ recoges gratis</span>}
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
  if (!hayCostoRecogida) return null;
  const gratisSiempre = puntosActivos.filter((p) => !p.cobra).map((p) => p.lugar).join(" y ");
  const pct = Math.min(100, Math.round((total / FREE_SHIPPING_FROM) * 100));
  const done = total >= FREE_SHIPPING_FROM;
  return (
    <div className="rounded-xl bg-brand-black/5 p-3">
      <p className="text-sm">
        {done ? (
          <span className="font-semibold text-green-800">🎉 ¡Recoges gratis en cualquier punto!</span>
        ) : (
          <>
            Agrega <strong>{formatMXN(FREE_SHIPPING_FROM - total)}</strong> más y recoges <strong>gratis</strong> en cualquier punto.
            {gratisSiempre && <span className="mt-0.5 block text-xs text-brand-gray">En {gratisSiempre} siempre es gratis.</span>}
          </>
        )}
      </p>
      <div
        className="mt-2 h-2 overflow-hidden rounded-full bg-brand-black/10"
        role="progressbar"
        aria-label="Avance para recoger gratis"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div className={`h-full rounded-full transition-all duration-500 ${done ? "bg-green-700" : "bg-brand-gold"}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

type AppliedCoupon = {
  code: string;
  type: string;
  discount: number;
  message: string;
};

export function CartDrawer() {
  const { items, total, count, open, setOpen, step: rawStep, setStep, setQty } = useCart();
  const step = CHECKOUT_URL ? rawStep : "cart";
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [error, setError] = useState("");
  const [customer, setCustomer] = useState<Customer>(EMPTY);
  const [remember, setRemember] = useState(true);
  const [hasSaved, setHasSaved] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponErr, setCouponErr] = useState("");
  const closeRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const punto = puntoPorId(customer.punto);
  const envio = costoPunto(punto, total);
  const descuento = appliedCoupon ? appliedCoupon.discount : 0;
  const totalFinal = Math.max(0, Math.round((total + envio - descuento) * 100) / 100);

  async function validateCouponRpc(rawCode: string, sub: number, ship: number) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/validar_cupon`, {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({ p_code: rawCode.trim().toUpperCase(), p_subtotal: sub, p_envio: ship }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rows: unknown = await res.json();
    return Array.isArray(rows) && rows[0] ? (rows[0] as Record<string, unknown>) : null;
  }

  async function applyCoupon(rawCode: string) {
    const clean = rawCode.trim().toUpperCase();
    if (!clean) return;
    setCouponBusy(true);
    setCouponErr("");
    try {
      const row = await validateCouponRpc(clean, total, envio);
      if (!row || !row.valid) {
        setAppliedCoupon(null);
        setCouponErr(String(row?.message ?? "Este cupón no es válido."));
      } else {
        setAppliedCoupon({
          code: String(row.code),
          type: String(row.type),
          discount: Math.round(Number(row.discount) * 100) / 100,
          message: String(row.message ?? "Cupón aplicado"),
        });
        setCouponInput("");
      }
    } catch {
      setCouponErr("No pudimos validar el cupón. Revisa tu conexión e inténtalo de nuevo.");
    } finally {
      setCouponBusy(false);
    }
  }

  // Revalidar el cupón aplicado si cambia el carrito o el punto de recogida.
  useEffect(() => {
    if (!appliedCoupon) return;
    if (items.length === 0) {
      setAppliedCoupon(null);
      return;
    }
    let alive = true;
    validateCouponRpc(appliedCoupon.code, total, envio)
      .then((row) => {
        if (!alive) return;
        if (!row || !row.valid) {
          setAppliedCoupon(null);
          setCouponErr(String(row?.message ?? "El cupón ya no aplica a este carrito."));
        } else {
          const nextDisc = Math.round(Number(row.discount) * 100) / 100;
          if (nextDisc !== appliedCoupon.discount) {
            setAppliedCoupon({ ...appliedCoupon, discount: nextDisc });
          }
        }
      })
      .catch(() => {
        /* mantener estado local si no hay red; el servidor revalida al pagar */
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total, envio, items.length, appliedCoupon?.code]);

  useEffect(() => {
    const saved = loadSavedCustomer(puntosActivos.map((p) => p.id));
    if (saved) {
      setCustomer({
        name: saved.name,
        email: saved.email,
        phone: saved.phone,
        punto: saved.punto || EMPTY.punto,
      });
      setHasSaved(true);
    }
  }, []);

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
    if (!open) {
      setStatus("idle");
      setError("");
    }
  }, [open]);

  useEffect(() => {
    if (open && items.length === 0) setStep("cart");
  }, [open, items.length, setStep]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
    setStatus("idle");
    setError("");
  }, [step]);

  async function checkout(e: React.FormEvent) {
    e.preventDefault();
    if (!CHECKOUT_URL) return;
    if (!isValidMxPhone(customer.phone)) {
      setError("Escribe un teléfono válido de 10 dígitos (puedes incluir +52 o espacios).");
      setStatus("error");
      return;
    }
    const cleanedCustomer = {
      ...customer,
      name: customer.name.trim(),
      email: customer.email.trim().toLowerCase(),
      phone: normalizeMxPhone(customer.phone),
    };
    if (remember) {
      saveCustomerProfile(cleanedCustomer);
      setHasSaved(true);
    } else {
      clearCustomerProfile();
      setHasSaved(false);
    }
    setStatus("loading");
    setError("");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20_000);
    let res: Response;
    try {
      res = await fetch(CHECKOUT_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          items: items.map((i) => ({ id: i.product.id, qty: i.qty })),
          customer: cleanedCustomer,
          ...(appliedCoupon ? { couponCode: appliedCoupon.code } : {}),
        }),
      });
    } catch (err) {
      const timedOut = err instanceof DOMException && err.name === "AbortError";
      console.error("Pago: no se pudo conectar con", CHECKOUT_URL, err);
      setError(
        timedOut
          ? "El servidor de pagos tardó demasiado en responder. Inténtalo de nuevo."
          : "No pudimos conectar con el servidor de pagos. Revisa tu internet e inténtalo de nuevo."
      );
      setStatus("error");
      return;
    } finally {
      clearTimeout(timer);
    }

    let data: { url?: string; orderId?: string; error?: string } = {};
    try {
      data = await res.json();
    } catch {
      console.error("Pago: la respuesta no es JSON. Código", res.status);
    }

    if (!res.ok || !data.url) {
      console.error("Pago: el servidor respondió", res.status, data);
      setError(
        (res.status === 400 || res.status === 429 || res.status === 403) && data.error
          ? data.error
          : `No pudimos abrir el pago (código ${res.status}). Inténtalo de nuevo.`
      );
      setStatus("error");
      return;
    }
    if (data.orderId) {
      saveOrderRef({
        folio: data.orderId.slice(0, 6).toUpperCase(),
        orderId: data.orderId,
        phone: normalizeMxPhone(customer.phone),
        createdAt: new Date().toISOString(),
        total: totalFinal,
        punto: customer.punto,
      });
    }
    try {
      await openCheckoutUrl(data.url);
      // En Android con Chrome Custom Tabs la vista sigue montada en segundo plano: reactivar el botón si el usuario regresa sin pagar.
      setStatus("idle");
    } catch (err) {
      console.error("Pago: URL inválida o fallo al abrir navegador", err);
      setError("No pudimos abrir la ventana de Mercado Pago. Inténtalo de nuevo.");
      setStatus("error");
    }
  }

  const renderField = (f: FieldDef) => {
    const hintId = f.hint ? `cart-hint-${f.key}` : undefined;
    return (
      <label key={f.key} className="col-span-2 block text-sm">
        <span className="font-medium text-brand-black/80">{f.label}</span>
        <input
          type={f.type ?? "text"}
          required={f.required ?? true}
          maxLength={f.maxLength}
          inputMode={f.inputMode}
          autoComplete={f.autoComplete}
          aria-describedby={hintId}
          value={customer[f.key]}
          onChange={(e) => setCustomer((c) => ({ ...c, [f.key]: e.target.value }))}
          className="field mt-1"
        />
        {f.hint && (
          <span id={hintId} className="mt-1 block text-xs text-brand-gray">
            {f.hint}
          </span>
        )}
      </label>
    );
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Carrito de compras">
      <div className="fade-in absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
      <aside className="drawer-in relative flex h-full w-full max-w-md flex-col bg-brand-ivory text-brand-black shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-brand-black/10 px-5 pb-3 pt-[calc(0.75rem+var(--safe-area-inset-top,env(safe-area-inset-top,0px)))]">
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
                    <div className="mt-3 rounded-xl border border-brand-black/15 bg-white p-3">
                      <p className="text-xs font-medium text-brand-black/75">¿Tienes un cupón de descuento?</p>
                      {appliedCoupon ? (
                        <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-green-700/10 px-3 py-2 text-xs text-green-900">
                          <span className="font-semibold">
                            ✓ {appliedCoupon.code} · -{formatMXN(appliedCoupon.discount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setAppliedCoupon(null);
                              setCouponErr("");
                            }}
                            className="font-semibold underline underline-offset-2"
                          >
                            Quitar
                          </button>
                        </div>
                      ) : (
                        <div className="mt-2 flex gap-2">
                          <input
                            type="text"
                            maxLength={24}
                            placeholder="Ej. BIENVENIDO10"
                            value={couponInput}
                            onChange={(e) => {
                              setCouponInput(e.target.value.toUpperCase());
                              if (couponErr) setCouponErr("");
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                void applyCoupon(couponInput);
                              }
                            }}
                            className="h-10 min-w-0 flex-1 rounded-lg border border-brand-black/25 bg-brand-ivory/40 px-3 text-sm uppercase focus:border-brand-goldDark focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={couponBusy || !couponInput.trim()}
                            onClick={() => void applyCoupon(couponInput)}
                            className="h-10 shrink-0 rounded-lg bg-brand-black px-4 text-xs font-semibold text-brand-ivory transition-colors hover:bg-brand-goldDark disabled:opacity-50"
                          >
                            {couponBusy ? "…" : "Aplicar"}
                          </button>
                        </div>
                      )}
                      {couponErr && (
                        <p role="alert" className="mt-1.5 text-xs text-red-700">
                          {couponErr}
                        </p>
                      )}
                    </div>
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
                    <legend className="sr-only">Datos de contacto y punto de recogida</legend>
                    <div className="col-span-2 flex items-center justify-between gap-2 rounded-xl border border-brand-black/10 bg-white px-3.5 py-2.5 text-xs">
                      <span className="truncate text-brand-black/80">
                        <strong className="text-brand-black">
                          {count} {count === 1 ? "producto" : "productos"}:
                        </strong>{" "}
                        {items.map((i) => (i.qty > 1 ? `${i.qty}× ${i.product.name}` : i.product.name)).join(", ")}
                      </span>
                      <button
                        type="button"
                        onClick={() => setStep("cart")}
                        className="shrink-0 font-semibold text-brand-goldDark underline underline-offset-2"
                      >
                        Editar
                      </button>
                    </div>
                    {hasSaved && (
                      <div className="col-span-2 flex items-center justify-between gap-2 rounded-xl border border-green-700/20 bg-green-700/10 px-3.5 py-2 text-xs text-green-900">
                        <span className="flex items-center gap-1.5 font-medium">
                          <IconCheck className="h-4 w-4 shrink-0 text-green-700" />
                          Datos recordados en este dispositivo
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            clearCustomerProfile();
                            setCustomer(EMPTY);
                            setHasSaved(false);
                          }}
                          className="shrink-0 font-semibold underline underline-offset-2 hover:text-brand-black"
                        >
                          Borrar
                        </button>
                      </div>
                    )}
                    <div className="col-span-2" role="radiogroup" aria-label="¿Dónde quieres recoger tu pedido?">
                      <p className="text-sm font-medium text-brand-black/80">¿Dónde quieres recoger tu pedido?</p>
                      <div className="mt-2 grid gap-2">
                        {puntosActivos.map((pt) => {
                          const on = customer.punto === pt.id;
                          const costo = costoPunto(pt, total);
                          return (
                            <label
                              key={pt.id}
                              className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-4 py-2 text-left transition-colors ${
                                on ? "border-brand-goldDark bg-brand-gold/15" : "border-brand-black/20 bg-white"
                              }`}
                            >
                              <input
                                type="radio"
                                name="punto-recogida"
                                value={pt.id}
                                checked={on}
                                onChange={() => setCustomer((c) => ({ ...c, punto: pt.id }))}
                                className="sr-only"
                              />
                              <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-brand-goldDark" : "border-brand-black/30"}`}>
                                {on && <span className="h-2.5 w-2.5 rounded-full bg-brand-goldDark" />}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block font-medium">{pt.lugar}</span>
                                <span className="block text-xs text-brand-gray">{pt.negocio}</span>
                                <span className="block text-xs font-medium text-brand-goldDark">{pt.tiempo}</span>
                              </span>
                              <span className={`shrink-0 text-sm font-semibold ${costo === 0 ? "text-green-800" : ""}`}>
                                {costo === 0 ? "Gratis" : formatMXN(costo)}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                      {!punto && <p className="mt-2 text-xs text-brand-gray">Elige un punto para continuar.</p>}
                    </div>
                    {punto && (
                      <div className="col-span-2 rounded-xl bg-brand-black/5 p-3 text-sm">
                        <p className="font-medium">
                          {punto.negocio} · {punto.lugar}
                        </p>
                        {punto.direccion ? (
                          <p className="text-brand-gray">{punto.direccion}</p>
                        ) : (
                          <p className="text-brand-gray">Te mandamos la ubicación exacta por WhatsApp.</p>
                        )}
                        <p className="mt-1 text-xs font-semibold text-brand-goldDark">{punto.tiempo}</p>
                        {punto.horario.length > 0 && (
                          <ul className="mt-1 text-brand-gray">
                            {punto.horario.map((h) => (
                              <li key={h.dias}>
                                {h.dias}: {h.horas}
                              </li>
                            ))}
                            {punto.nota && <li>{punto.nota}</li>}
                          </ul>
                        )}
                        <p className="mt-2 text-xs text-brand-gray">{costoTexto(punto)}. Te avisamos por WhatsApp cuando tu pedido esté listo.</p>
                      </div>
                    )}
                    {TOP.map(renderField)}
                    <div className="col-span-2 rounded-xl border border-brand-black/15 bg-white p-3">
                      {appliedCoupon ? (
                        <div className="flex items-center justify-between gap-2 text-xs text-green-900">
                          <span className="font-semibold">
                            ✓ Cupón {appliedCoupon.code} (-{formatMXN(appliedCoupon.discount)})
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setAppliedCoupon(null);
                              setCouponErr("");
                            }}
                            className="font-semibold underline underline-offset-2"
                          >
                            Quitar
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              maxLength={24}
                              placeholder="¿Tienes un cupón?"
                              value={couponInput}
                              onChange={(e) => {
                                setCouponInput(e.target.value.toUpperCase());
                                if (couponErr) setCouponErr("");
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  void applyCoupon(couponInput);
                                }
                              }}
                              className="h-10 min-w-0 flex-1 rounded-lg border border-brand-black/25 bg-brand-ivory/40 px-3 text-sm uppercase focus:border-brand-goldDark focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={couponBusy || !couponInput.trim()}
                              onClick={() => void applyCoupon(couponInput)}
                              className="h-10 shrink-0 rounded-lg bg-brand-black px-4 text-xs font-semibold text-brand-ivory hover:bg-brand-goldDark disabled:opacity-50"
                            >
                              {couponBusy ? "…" : "Aplicar"}
                            </button>
                          </div>
                          {couponErr && (
                            <p role="alert" className="mt-1.5 text-xs text-red-700">
                              {couponErr}
                            </p>
                          )}
                        </>
                      )}
                    </div>
                    <label className="col-span-2 flex cursor-pointer items-start gap-2.5 pt-1 text-xs text-brand-black/80">
                      <input
                        type="checkbox"
                        checked={remember}
                        onChange={(e) => setRemember(e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-brand-goldDark"
                      />
                      <span>Recordar mis datos en este dispositivo para comprar más rápido la próxima vez.</span>
                    </label>
                  </fieldset>
                )
              )}
            </div>

            <div className="border-t border-brand-black/10 bg-brand-ivory px-5 pb-[calc(1rem+var(--safe-area-inset-bottom,env(safe-area-inset-bottom,0px)))] pt-4 shadow-[0_-8px_24px_-12px_rgba(0,0,0,0.25)]">
              <div className="space-y-1 text-sm text-brand-gray">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatMXN(total)}</span>
                </div>
                <div className="flex justify-between">
                  <span>{punto ? `Recoger en ${punto.lugar}` : "Recoger"}</span>
                  <span className={envio === 0 ? "font-semibold text-green-800" : ""}>{envio === 0 ? "Gratis" : formatMXN(envio)}</span>
                </div>
                {appliedCoupon && descuento > 0 && (
                  <div className="flex justify-between font-medium text-green-800">
                    <span>Cupón {appliedCoupon.code}</span>
                    <span>-{formatMXN(descuento)}</span>
                  </div>
                )}
              </div>
              <div className="mt-1 flex justify-between font-display text-2xl">
                <span>Total</span>
                <span>{formatMXN(totalFinal)}</span>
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
                    disabled={status === "loading" || !punto}
                    className="h-14 flex-1 rounded-full bg-brand-black text-lg font-medium text-brand-ivory transition-colors hover:bg-brand-goldDark disabled:opacity-60"
                  >
                    {status === "loading" ? "Abriendo el pago…" : "Pagar con Mercado Pago"}
                  </button>
                </div>
              )}
              {step === "datos" && (
                <p className="mt-2 text-center text-xs text-brand-gray">
                  Pago seguro con tarjeta de débito o crédito. Al continuar aceptas nuestro{" "}
                  <Link href="/privacidad/" onClick={() => setOpen(false)} className="underline underline-offset-2">
                    aviso de privacidad
                  </Link>{" "}
                  y{" "}
                  <Link href="/devoluciones/" onClick={() => setOpen(false)} className="underline underline-offset-2">
                    política de devoluciones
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
