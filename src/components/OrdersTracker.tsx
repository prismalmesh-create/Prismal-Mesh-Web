"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/config";
import { loadSavedOrders, removeOrderRef, saveOrderRef, type SavedOrderRef } from "@/lib/myOrders";
import { formatMXN } from "@/lib/products";
import { puntoPorId } from "@/lib/puntos";
import { buildCustomerQrPayload, generateQrDataUrl } from "@/lib/qr";
import { supportHref } from "@/lib/site";
import { isValidMxPhone, normalizeMxPhone } from "@/lib/text";
import { IconCheck, IconMessage, IconPackage, IconSearch, IconStore, IconTrash } from "./Icons";

type TrackedItem = { name: string; qty: number; price: number };
type TrackedOrder = {
  folio: string;
  created_at: string;
  updated_at: string | null;
  status: string; // pending | paid | failed | refunded | review
  delivery_status: string; // pendiente | preparando | en_camino | en_punto | entregado | no_entregado | cancelado
  delivered_at: string | null;
  total: number;
  punto: string | null;
  items: TrackedItem[];
  delivery_pin: string | null;
};

type CardEntry = {
  ref: SavedOrderRef;
  loading: boolean;
  order: TrackedOrder | null;
  notFound?: boolean;
  error?: boolean;
};

async function fetchOrder(folioOrId: string, phone: string): Promise<TrackedOrder | null> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/consultar_pedido`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_KEY,
      "Content-Type": "application/json",
    },
    cache: "no-store",
    body: JSON.stringify({
      p_folio: folioOrId,
      p_phone: normalizeMxPhone(phone),
    }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const rows: unknown = await res.json();
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const r = rows[0] as Record<string, unknown>;
  return {
    folio: String(r.folio),
    created_at: String(r.created_at),
    updated_at: r.updated_at ? String(r.updated_at) : null,
    status: String(r.status),
    delivery_status: String(r.delivery_status),
    delivered_at: r.delivered_at ? String(r.delivered_at) : null,
    total: Number(r.total),
    punto: r.punto ? String(r.punto) : null,
    delivery_pin: typeof r.delivery_pin === "string" && /^\d{4}$/.test(r.delivery_pin) ? r.delivery_pin : null,
    items: Array.isArray(r.items)
      ? (r.items as Record<string, unknown>[]).map((it) => ({
          name: String(it.name ?? ""),
          qty: Number(it.qty ?? 0),
          price: Number(it.price ?? 0),
        }))
      : [],
  };
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("es-MX", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function pagoBadge(status: string): { label: string; cls: string } {
  switch (status) {
    case "paid":
      return { label: "Pago confirmado", cls: "bg-green-500/20 text-green-300 border-green-500/40" };
    case "pending":
      return { label: "Pago pendiente", cls: "bg-amber-500/20 text-amber-200 border-amber-500/40" };
    case "failed":
      return { label: "Pago no completado", cls: "bg-red-500/20 text-red-300 border-red-500/40" };
    case "refunded":
      return { label: "Reembolsado", cls: "bg-purple-500/20 text-purple-200 border-purple-500/40" };
    case "review":
      return { label: "En revisión", cls: "bg-amber-500/20 text-amber-200 border-amber-500/40" };
    default:
      return { label: status, cls: "bg-white/10 text-brand-ivory/80 border-white/20" };
  }
}

function deliveryStepIndex(order: TrackedOrder, esPuntoExterno: boolean): number {
  if (order.status !== "paid") return 0;
  if (esPuntoExterno) {
    switch (order.delivery_status) {
      case "pendiente":
        return 1;
      case "preparando":
        return 2;
      case "en_camino":
        return 3;
      case "en_punto":
        return 4;
      case "entregado":
        return 5;
      default:
        return 1;
    }
  }
  switch (order.delivery_status) {
    case "pendiente":
      return 1;
    case "preparando":
      return 2;
    case "en_camino":
    case "en_punto":
      return 3;
    case "entregado":
      return 4;
    default:
      return 1;
  }
}

function PickupPass({ folio, pin, ready }: { folio: string; pin: string; ready: boolean }) {
  const [qrUrl, setQrUrl] = useState("");
  useEffect(() => {
    let alive = true;
    generateQrDataUrl(buildCustomerQrPayload(folio, pin), 180)
      .then((u) => {
        if (alive) setQrUrl(u);
      })
      .catch(() => {
        /* fallback solo texto PIN + Folio */
      });
    return () => {
      alive = false;
    };
  }, [folio, pin]);

  return (
    <div
      className={`mt-4 rounded-xl border p-4 ${
        ready ? "border-brand-gold bg-brand-gold/10" : "border-white/15 bg-black/30"
      }`}
    >
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1.5">
          {qrUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qrUrl} alt={`Código QR de entrega pedido #${folio}`} className="h-full w-full object-contain" />
          ) : (
            <span className="text-xs font-semibold text-brand-black">QR #{folio}</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-goldLight">
            {ready ? "¡Tu paquete está listo! · Pase de recolección" : "Pase de recolección (guárdalo para recoger)"}
          </p>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-1">
            <div>
              <span className="block text-[0.6875rem] uppercase tracking-wider text-brand-ivory/60">Folio</span>
              <span className="font-mono text-2xl font-bold text-brand-ivory">#{folio}</span>
            </div>
            <div>
              <span className="block text-[0.6875rem] uppercase tracking-wider text-brand-ivory/60">PIN secreto</span>
              <span className="font-mono text-2xl font-bold tracking-[0.18em] text-brand-goldLight">{pin}</span>
            </div>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-brand-ivory/75">
            Muestra este código QR (o dicta tu folio y PIN de 4 dígitos) en el mostrador al recibir tu paquete. No lo compartas antes de recoger.
          </p>
        </div>
      </div>
    </div>
  );
}

function OrderTrackingCard({ entry, onRemove }: { entry: CardEntry; onRemove: () => void }) {
  const { ref, loading, order, notFound, error } = entry;
  const punto = puntoPorId(order?.punto ?? ref.punto ?? "");
  const esPuntoExterno = Boolean(punto && punto.id !== "san-nicolas");
  const pago = pagoBadge(order?.status ?? "pending");
  const stepIdx = order ? deliveryStepIndex(order, esPuntoExterno) : 0;
  const hasIssue =
    order &&
    (order.status === "failed" ||
      order.status === "refunded" ||
      order.status === "review" ||
      order.delivery_status === "no_entregado" ||
      order.delivery_status === "cancelado");

  const steps = esPuntoExterno
    ? [
        { key: "pago", label: "Pago confirmado" },
        { key: "prep", label: "Preparando" },
        { key: "camino", label: "En camino al punto" },
        { key: "punto", label: punto?.negocio ? `Listo en ${punto.negocio}` : "Listo en el punto" },
        { key: "entregado", label: "Entregado" },
      ]
    : [
        { key: "pago", label: "Pago confirmado" },
        { key: "prep", label: "Preparando" },
        { key: "listo", label: "Listo para recoger" },
        { key: "entregado", label: "Entregado" },
      ];

  const isReady =
    Boolean(order && order.status === "paid") &&
    (order?.delivery_status === "en_punto" || (!esPuntoExterno && order?.delivery_status === "en_camino"));

  const itemsSubtotal = order ? order.items.reduce((n, i) => n + i.qty * i.price, 0) : 0;
  const envio = order ? Math.max(0, Math.round((order.total - itemsSubtotal) * 100) / 100) : 0;

  return (
    <article className="overflow-hidden rounded-2xl border border-brand-gold/25 bg-[#151518] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-2xl text-brand-ivory">Pedido #{order?.folio ?? ref.folio}</h3>
            {order && <span className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${pago.cls}`}>{pago.label}</span>}
          </div>
          <p className="mt-1 text-xs text-brand-ivory/60">
            {formatDate(order?.created_at ?? ref.createdAt)}
            {punto ? ` · ${punto.lugar}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {(order || ref.total !== undefined) && (
            <p className="font-display text-2xl text-brand-goldLight">{formatMXN(order ? order.total : ref.total ?? 0)}</p>
          )}
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Quitar pedido #${ref.folio} de este dispositivo`}
            title="Quitar de este dispositivo"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 text-brand-ivory/60 hover:border-white/35 hover:text-brand-ivory"
          >
            <IconTrash className="h-4 w-4" />
          </button>
        </div>
      </div>

      {loading && !order ? (
        <div className="mt-4 space-y-2">
          <div className="skeleton h-4 w-2/3 rounded" />
          <div className="skeleton h-10 w-full rounded-xl" />
        </div>
      ) : error && !order ? (
        <p className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
          No pudimos consultar el estado ahora mismo. Toca “Actualizar” cuando tengas conexión.
        </p>
      ) : notFound ? (
        <p className="mt-4 rounded-xl border border-white/15 bg-white/5 p-3 text-sm text-brand-ivory/75">
          No encontramos este pedido con ese folio y teléfono. Si acabas de iniciar el pago sin completarlo, puede haberse cancelado.
        </p>
      ) : order ? (
        <>
          {/* Barra de progreso visual del envío / recogida */}
          {!hasIssue ? (
            <ol
              className={`mt-5 grid grid-cols-2 gap-2 ${esPuntoExterno ? "sm:grid-cols-5" : "sm:grid-cols-4"}`}
              aria-label="Estado del pedido"
            >
              {steps.map((s, idx) => {
                const num = idx + 1;
                const done = stepIdx >= num;
                const current = stepIdx === num;
                return (
                  <li
                    key={s.key}
                    className={`rounded-xl border p-3 text-xs transition-colors ${
                      done
                        ? current
                          ? "border-brand-gold bg-brand-gold/15 text-brand-goldLight"
                          : "border-green-500/35 bg-green-500/10 text-green-200"
                        : "border-white/10 bg-white/[0.03] text-brand-ivory/45"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-semibold">
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[0.7rem] ${
                          done ? "bg-brand-gold text-brand-black" : "border border-white/25 text-brand-ivory/50"
                        }`}
                      >
                        {done ? <IconCheck className="h-3.5 w-3.5" /> : num}
                      </span>
                      <span>{s.label}</span>
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : (
            <div className="mt-4 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-sm text-amber-100">
              {order.status === "failed" && "El pago no se completó. Puedes volver a intentarlo desde la tienda."}
              {order.status === "refunded" && "Este pedido fue reembolsado en Mercado Pago."}
              {order.status === "review" && "Tu pago está en revisión manual. Escríbenos si necesitas ayuda."}
              {order.status === "paid" && order.delivery_status === "no_entregado" && "No se pudo concretar la entrega. Te contactaremos por WhatsApp para coordinar."}
              {order.status === "paid" && order.delivery_status === "cancelado" && "Este pedido fue cancelado."}
            </div>
          )}

          {order.status === "pending" && (
            <p className="mt-3 text-xs text-brand-ivory/70">
              Mercado Pago está validando tu pago. Tu estado cambiará a “Pago confirmado” en cuanto se acredite.
            </p>
          )}
          {order.delivered_at && order.delivery_status === "entregado" && (
            <p className="mt-3 text-xs text-green-300">Entregado el {formatDate(order.delivered_at)}.</p>
          )}

          {/* Pase de recolección con QR + PIN secreto de 4 dígitos */}
          {order.status === "paid" && order.delivery_pin && !hasIssue && (
            <PickupPass folio={order.folio} pin={order.delivery_pin} ready={isReady} />
          )}

          {/* Punto de recogida */}
          {punto && (
            <div className="mt-4 rounded-xl border border-brand-gold/20 bg-black/30 p-3.5 text-sm">
              <p className="flex items-center gap-2 font-medium text-brand-goldLight">
                <IconStore className="h-4 w-4 shrink-0" />
                Recoger en {punto.negocio} ({punto.lugar})
              </p>
              <p className="mt-1 text-xs text-brand-ivory/75">
                {punto.direccion || "Te enviamos la ubicación exacta por WhatsApp en cuanto esté listo."}
              </p>
              <p className="mt-1 text-xs font-medium text-brand-goldLight/90">{punto.tiempo}</p>
              {punto.horario.length > 0 && (
                <ul className="mt-1.5 space-y-0.5 text-xs text-brand-ivory/65">
                  {punto.horario.map((h) => (
                    <li key={h.dias}>
                      {h.dias}: {h.horas}
                    </li>
                  ))}
                  {punto.nota && <li>{punto.nota}</li>}
                </ul>
              )}
            </div>
          )}

          {/* Productos del pedido */}
          {order.items.length > 0 && (
            <div className="mt-4 border-t border-white/10 pt-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-ivory/55">Productos</p>
              <ul className="mt-2 space-y-1.5 text-sm">
                {order.items.map((it, i) => (
                  <li key={`${it.name}-${i}`} className="flex justify-between gap-3 text-brand-ivory/85">
                    <span>
                      <strong>{it.qty}×</strong> {it.name}
                    </span>
                    <span className="shrink-0">{formatMXN(it.qty * it.price)}</span>
                  </li>
                ))}
                {envio > 0 && (
                  <li className="flex justify-between gap-3 text-xs text-brand-ivory/65">
                    <span>Envío al punto de recogida</span>
                    <span>{formatMXN(envio)}</span>
                  </li>
                )}
              </ul>
            </div>
          )}

          {(() => {
            const help = supportHref(
              `Hola, tengo una duda sobre mi pedido #${order.folio}.`,
              `Consulta sobre pedido #${order.folio}`,
            );
            return (
              <div className="mt-4 border-t border-white/10 pt-3">
                <a
                  href={help.href}
                  target={help.isWhatsApp ? "_blank" : undefined}
                  rel={help.isWhatsApp ? "noopener noreferrer" : undefined}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-brand-gold/35 px-4 text-xs font-medium text-brand-ivory/85 transition-colors hover:border-brand-goldLight hover:text-brand-goldLight"
                >
                  <IconMessage className="h-4 w-4 text-brand-gold" />
                  {help.isWhatsApp ? "Consultar por WhatsApp" : "¿Duda con este pedido? Escríbenos"}
                </a>
              </div>
            );
          })()}
        </>
      ) : null}
    </article>
  );
}

export default function OrdersTracker() {
  const [entries, setEntries] = useState<CardEntry[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [folioInput, setFolioInput] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");

  const refreshAll = useCallback(async (refs: SavedOrderRef[]) => {
    setEntries(refs.map((ref) => ({ ref, loading: true, order: null })));
    const results = await Promise.all(
      refs.map(async (ref): Promise<CardEntry> => {
        try {
          const order = await fetchOrder(ref.orderId ?? ref.folio, ref.phone);
          return order ? { ref, loading: false, order } : { ref, loading: false, order: null, notFound: true };
        } catch {
          return { ref, loading: false, order: null, error: true };
        }
      }),
    );
    setEntries(results);
  }, []);

  useEffect(() => {
    const saved = loadSavedOrders();
    setHydrated(true);
    if (saved.length > 0) void refreshAll(saved);
  }, [refreshAll]);

  async function onSearch(e: React.FormEvent) {
    e.preventDefault();
    setSearchError("");
    const cleanFolio = folioInput.replace(/^#/, "").trim();
    if (!/^[0-9a-f-]{6,36}$/i.test(cleanFolio)) {
      setSearchError("Escribe los 6 caracteres de tu folio (ejemplo: A1B2C3).");
      return;
    }
    if (!isValidMxPhone(phoneInput)) {
      setSearchError("Escribe el teléfono de 10 dígitos con el que hiciste tu compra.");
      return;
    }
    setSearching(true);
    try {
      const normalizedPhone = normalizeMxPhone(phoneInput);
      const found = await fetchOrder(cleanFolio, normalizedPhone);
      if (!found) {
        setSearchError("No encontramos ningún pedido con ese folio y teléfono. Revisa los datos e inténtalo de nuevo.");
        return;
      }
      const nextRefs = saveOrderRef({
        folio: found.folio,
        phone: normalizedPhone,
        createdAt: found.created_at,
        total: found.total,
        punto: found.punto ?? undefined,
      });
      setFolioInput("");
      setPhoneInput("");
      setEntries((prev) => {
        const rest = prev.filter((x) => !(x.ref.folio === found.folio && x.ref.phone === normalizedPhone));
        const savedRef = nextRefs[0];
        return [{ ref: savedRef, loading: false, order: found }, ...rest];
      });
    } catch {
      setSearchError("No pudimos consultar el pedido en este momento. Revisa tu conexión e inténtalo de nuevo.");
    } finally {
      setSearching(false);
    }
  }

  function onRemove(ref: SavedOrderRef) {
    removeOrderRef(ref.folio, ref.phone);
    setEntries((prev) => prev.filter((x) => !(x.ref.folio === ref.folio && x.ref.phone === ref.phone)));
  }

  return (
    <section className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-brand-gold">Seguimiento en vivo</p>
          <h1 className="mt-2 font-display text-3xl sm:text-5xl">Mis compras</h1>
          <p className="mt-2 text-brand-ivory/75">
            Consulta el estado de pago y entrega de tus pedidos sin necesidad de crear una cuenta.
          </p>
        </div>
        {entries.length > 0 && (
          <button
            type="button"
            onClick={() => void refreshAll(entries.map((e) => e.ref))}
            className="h-11 rounded-full border border-brand-gold/45 px-5 text-sm font-medium text-brand-goldLight hover:border-brand-goldLight"
          >
            ↻ Actualizar estados
          </button>
        )}
      </div>

      {/* Formulario para buscar un pedido con Folio + Teléfono */}
      <form
        onSubmit={onSearch}
        className="mt-8 rounded-2xl border border-brand-gold/25 bg-[#151518] p-5"
      >
        <h2 className="flex items-center gap-2 font-display text-xl text-brand-ivory">
          <IconSearch className="h-5 w-5 text-brand-gold" />
          Buscar un pedido
        </h2>
        <p className="mt-1 text-sm text-brand-ivory/70">
          Ingresa tu número de folio (6 caracteres) y el teléfono que registraste al pagar.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="text-brand-ivory/80">Folio del pedido</span>
            <input
              type="text"
              required
              maxLength={37}
              placeholder="Ej. A1B2C3"
              value={folioInput}
              onChange={(e) => setFolioInput(e.target.value)}
              className="mt-1 h-12 w-full rounded-xl border border-brand-gold/30 bg-[#0e0e10] px-4 text-base uppercase text-brand-ivory placeholder:normal-case placeholder:text-brand-ivory/40 focus:border-brand-gold focus:outline-none"
            />
          </label>
          <label className="block text-sm">
            <span className="text-brand-ivory/80">Teléfono (10 dígitos)</span>
            <input
              type="tel"
              required
              inputMode="tel"
              autoComplete="tel"
              maxLength={24}
              placeholder="Ej. 222 123 4567"
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              className="mt-1 h-12 w-full rounded-xl border border-brand-gold/30 bg-[#0e0e10] px-4 text-base text-brand-ivory placeholder:text-brand-ivory/40 focus:border-brand-gold focus:outline-none"
            />
          </label>
        </div>
        {searchError && (
          <p role="alert" className="mt-3 rounded-xl border border-red-500/40 bg-red-500/15 p-3 text-sm text-red-200">
            {searchError}
          </p>
        )}
        <button
          type="submit"
          disabled={searching}
          className="mt-4 h-12 w-full rounded-full bg-brand-gold px-6 text-base font-semibold text-brand-black transition-colors hover:bg-brand-goldLight disabled:opacity-60 sm:w-auto"
        >
          {searching ? "Buscando…" : "Ver estado del pedido"}
        </button>
      </form>

      {/* Lista de compras guardadas en el dispositivo */}
      <div className="mt-8">
        <h2 className="font-display text-2xl">Tus pedidos recientes</h2>
        {!hydrated ? (
          <p className="mt-4 text-sm text-brand-ivory/60">Cargando…</p>
        ) : entries.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-brand-gold/25 bg-[#151518] p-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-gold/15 text-brand-gold">
              <IconPackage className="h-7 w-7" />
            </div>
            <p className="mt-4 font-display text-2xl">Aún no tienes compras guardadas aquí</p>
            <p className="mt-2 text-sm text-brand-ivory/70">
              Cada compra que hagas en este dispositivo aparecerá aquí automáticamente con su estado de entrega.
              Si compraste desde otro celular, búscala arriba con tu folio y teléfono.
            </p>
            <Link
              href="/tienda/"
              className="mt-6 inline-flex h-12 items-center rounded-full bg-brand-gold px-8 font-semibold text-brand-black hover:bg-brand-goldLight"
            >
              Explorar la tienda
            </Link>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {entries.map((entry) => (
              <OrderTrackingCard
                key={`${entry.ref.folio}-${entry.ref.phone}`}
                entry={entry}
                onRemove={() => onRemove(entry.ref)}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
