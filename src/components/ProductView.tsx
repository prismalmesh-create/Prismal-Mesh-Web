"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useCart } from "@/components/CartProvider";
import { useCatalog } from "@/components/CatalogProvider";
import { useSavedLists } from "@/components/SavedListsProvider";
import Gallery from "@/components/Gallery";
import ProductGrid from "@/components/ProductGrid";
import RecentlyViewed from "@/components/RecentlyViewed";
import { parseDescripcion } from "@/lib/descripcion";
import { shareProduct } from "@/lib/native";
import { CATEGORY_LABEL, FREE_SHIPPING_FROM, discountPercent, formatMXN, type Category } from "@/lib/products";
import {
  IconBack,
  IconCart,
  IconClock,
  IconHeart,
  IconMessage,
  IconPlus,
  IconShare,
  IconShield,
  IconStore,
} from "@/components/Icons";
import { LUGARES_TEXTO, hayCostoRecogida } from "@/lib/puntos";
import { ESTIMATED_PICKUP_TEXT, WARRANTY_TEXT, supportHref } from "@/lib/site";

function Detail() {
  const id = useSearchParams().get("id");
  const { add, buyNow, items } = useCart();
  const { products, status, reload } = useCatalog();
  const { isFavorite, toggleFavorite, recordView } = useSavedLists();
  const [shareNote, setShareNote] = useState("");
  const product = products.find((p) => p.id === id);
  const index = Math.max(0, products.findIndex((p) => p.id === id));

  useEffect(() => {
    if (product) {
      document.title = `${product.name} | Prismal Mesh`;
      recordView(product.id);
    }
  }, [product, recordView]);

  if (status === "loading") {
    return (
      <div className="grid gap-8 md:grid-cols-[1.1fr_1fr]" aria-busy="true" aria-label="Cargando producto">
        <div className="skeleton aspect-square rounded-2xl" />
        <div className="space-y-3">
          <div className="skeleton h-8 w-4/5 rounded" />
          <div className="skeleton h-10 w-1/3 rounded" />
          <div className="skeleton h-24 rounded" />
        </div>
      </div>
    );
  }
  if (status === "error") {
    return (
      <div className="text-brand-ivory/70">
        <p>No pudimos cargar el producto.</p>
        <button type="button" onClick={reload} className="mt-3 underline underline-offset-4">Reintentar</button>
      </div>
    );
  }
  if (!product) {
    return (
      <div className="text-brand-ivory/70">
        <p>No encontramos este producto.</p>
        <Link href="/tienda/" className="mt-3 inline-block underline underline-offset-4">Ver toda la tienda</Link>
      </div>
    );
  }

  const soldOut = product.stock <= 0;
  const inCart = items.find((it) => it.product.id === product.id)?.qty ?? 0;
  const fav = isFavorite(product.id);
  const label = soldOut ? "Agotado" : inCart > 0 ? `Agregar otro (${inCart} en carrito)` : "Agregar al carrito";
  const { promo, intro, puntos } = parseDescripcion(product.description);
  const shareUrl = `https://prismalmesh.com/producto/?id=${encodeURIComponent(product.id)}`;
  const ask = supportHref(
    soldOut
      ? `Hola, me interesa "${product.name}" (${shareUrl}). ¿Me avisan cuando vuelva a estar disponible?`
      : `Hola, tengo una duda sobre "${product.name}" (${shareUrl}).`,
    `Duda sobre ${product.name}`,
  );

  async function onShare() {
    if (!product) return;
    const result = await shareProduct({
      title: product.name,
      text: `${product.name} · ${formatMXN(product.price)} en Prismal Mesh`,
      url: shareUrl,
    });
    if (result === "copied") {
      setShareNote("Enlace copiado");
      setTimeout(() => setShareNote(""), 2500);
    }
  }

  return (
    <>
    <div className="grid gap-6 md:grid-cols-[1.1fr_1fr] md:gap-14">
      <div className="md:sticky md:top-24 md:self-start">
        <Gallery images={product.images} name={product.name} seed={index} />
      </div>
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href={`/tienda/?categoria=${product.category}`}
            className="inline-flex min-h-9 items-center rounded-full border border-brand-gold/40 px-3 text-xs text-brand-goldLight hover:border-brand-goldLight"
          >
            {CATEGORY_LABEL[product.category as Category] ?? product.category}
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => toggleFavorite(product.id)}
              aria-pressed={fav}
              aria-label={fav ? `Quitar ${product.name} de favoritos` : `Guardar ${product.name} en favoritos`}
              className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors ${
                fav
                  ? "border-rose-400/60 bg-rose-500/15 text-rose-300"
                  : "border-brand-gold/35 text-brand-ivory/85 hover:border-brand-goldLight hover:text-brand-goldLight"
              }`}
            >
              <IconHeart filled={fav} className="h-4 w-4" />
              {fav ? "Guardado" : "Guardar"}
            </button>
            <button
              type="button"
              onClick={() => void onShare()}
              aria-label={`Compartir ${product.name}`}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-brand-gold/35 px-3.5 text-xs font-medium text-brand-ivory/85 hover:border-brand-goldLight hover:text-brand-goldLight"
            >
              <IconShare className="h-4 w-4" />
              {shareNote || "Compartir"}
            </button>
          </div>
        </div>
        <h1 className="mt-4 font-display text-3xl leading-tight sm:text-4xl">{product.name}</h1>
        <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-2">
          <p className="font-display text-4xl text-brand-goldLight">{formatMXN(product.price)}</p>
          {product.compareAtPrice && product.compareAtPrice > product.price && (
            <span className="text-lg text-brand-ivory/45 line-through">{formatMXN(product.compareAtPrice)}</span>
          )}
          {(() => {
            const pct = discountPercent(product.price, product.compareAtPrice);
            if (!pct || !product.compareAtPrice) return null;
            return (
              <span className="rounded-full bg-green-600/20 px-3 py-1 text-xs font-semibold text-green-300 ring-1 ring-green-500/40">
                {pct}% OFF · Ahorras {formatMXN(product.compareAtPrice - product.price)}
              </span>
            );
          })()}
          {soldOut ? (
            <span className="rounded-full bg-brand-ivory px-3 py-1 text-xs font-medium text-brand-black">Agotado</span>
          ) : product.stock <= 3 ? (
            <span className="rounded-full bg-brand-gold px-3 py-1 text-xs font-medium text-brand-black">
              {product.stock === 1 ? "¡Última pieza!" : `Quedan ${product.stock}`}
            </span>
          ) : null}
        </div>

        {promo && (
          <p className="mt-5 rounded-lg border border-brand-gold/40 bg-brand-gold/10 px-4 py-3 text-sm text-brand-goldLight">
            {promo}
          </p>
        )}
        {intro && <p className="mt-5 whitespace-pre-line leading-relaxed text-brand-ivory/85">{intro}</p>}
        {puntos.length > 0 && (
          <ul className="mt-5 space-y-2.5">
            {puntos.map((t) => (
              <li key={t} className="flex gap-3 text-[0.9375rem] leading-relaxed text-brand-ivory/80">
                <svg viewBox="0 0 20 20" className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m4 10.5 4 4 8-9" />
                </svg>
                <span>{t}</span>
              </li>
            ))}
          </ul>
        )}

        {/* Computadora: botones en la columna. Celular: barra fija abajo, al alcance del pulgar. */}
        <div className="mt-8 hidden flex-wrap gap-3 md:flex">
          {!soldOut && (
            <button
              type="button"
              onClick={() => buyNow(product.id)}
              className="flex h-14 items-center justify-center rounded-full bg-brand-gold px-10 text-lg font-semibold text-brand-black transition hover:bg-brand-goldLight active:scale-[0.98]"
            >
              Comprar ahora
            </button>
          )}
          <button
            type="button"
            disabled={soldOut}
            onClick={() => add(product.id)}
            className={`flex h-14 items-center justify-center gap-2 rounded-full px-8 text-base font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${
              soldOut
                ? "bg-brand-gold text-brand-black"
                : "border border-brand-gold/55 text-brand-goldLight hover:border-brand-goldLight hover:bg-brand-gold/10"
            }`}
          >
            {!soldOut && <IconPlus />}
            {label}
          </button>
        </div>

        <ul className="mt-6 space-y-3 rounded-2xl border border-brand-gold/20 p-4 text-sm text-brand-ivory/85">
          <li className="flex items-start gap-3">
            <IconStore className="h-5 w-5 shrink-0 text-brand-gold" />
            <span>
              Recógelo en uno de nuestros <strong className="text-brand-goldLight">puntos de recolección</strong> ({LUGARES_TEXTO}).{" "}
              {hayCostoRecogida ? (
                <>
                  En San Nicolás siempre es gratis; en los demás puntos, <strong className="text-brand-goldLight">gratis desde {formatMXN(FREE_SHIPPING_FROM)}</strong>.
                </>
              ) : (
                <strong className="text-brand-goldLight">Sin costo.</strong>
              )}
            </span>
          </li>
          <li className="flex items-start gap-3">
            <IconClock className="h-5 w-5 shrink-0 text-brand-gold" />
            <span>{ESTIMATED_PICKUP_TEXT}</span>
          </li>
          <li className="flex items-start gap-3">
            <IconShield className="h-5 w-5 shrink-0 text-brand-gold" />
            <span>{WARRANTY_TEXT}</span>
          </li>
        </ul>

        <a
          href={ask.href}
          target={ask.isWhatsApp ? "_blank" : undefined}
          rel={ask.isWhatsApp ? "noopener noreferrer" : undefined}
          className="mt-4 inline-flex h-11 items-center gap-2 rounded-full border border-brand-gold/35 px-5 text-sm font-medium text-brand-ivory/90 transition-colors hover:border-brand-goldLight hover:text-brand-goldLight"
        >
          <IconMessage className="h-4 w-4 text-brand-gold" />
          {soldOut
            ? ask.isWhatsApp
              ? "Avísame por WhatsApp cuando vuelva"
              : "Avísame cuando vuelva a haber stock"
            : ask.isWhatsApp
              ? "Preguntar por WhatsApp"
              : "¿Duda sobre este producto? Escríbenos"}
        </a>
      </div>

      <div className="fixed inset-x-0 bottom-[calc(4rem+var(--safe-area-inset-bottom,env(safe-area-inset-bottom,0px)))] z-20 border-t border-brand-gold/25 bg-brand-black/95 px-4 py-3 backdrop-blur md:hidden">
        <div className="mx-auto flex max-w-lg items-center gap-2.5">
          {soldOut ? (
            <>
              <p className="font-display text-2xl leading-none text-brand-goldLight">{formatMXN(product.price)}</p>
              <a
                href={ask.href}
                target={ask.isWhatsApp ? "_blank" : undefined}
                rel={ask.isWhatsApp ? "noopener noreferrer" : undefined}
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full border border-brand-gold/60 px-4 text-sm font-semibold text-brand-goldLight"
              >
                <IconMessage className="h-4 w-4" />
                Avísame cuando vuelva
              </a>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => add(product.id)}
                aria-label={label}
                className="flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-full border border-brand-gold/55 px-4 text-sm font-semibold text-brand-goldLight transition active:scale-[0.98]"
              >
                <IconCart className="h-5 w-5" />
                <span>{inCart > 0 ? `+1 (${inCart})` : "Carrito"}</span>
              </button>
              <button
                type="button"
                onClick={() => buyNow(product.id)}
                className="flex h-12 flex-1 items-center justify-center rounded-full bg-brand-gold px-4 text-base font-semibold text-brand-black transition active:scale-[0.98]"
              >
                Comprar · {formatMXN(product.price)}
              </button>
            </>
          )}
        </div>
      </div>
    </div>

    {products.some((p) => p.category === product.category && p.id !== product.id) && (
      <section className="mt-14 border-t border-brand-gold/20 pt-10 md:mt-20">
        <h2 className="font-display text-2xl sm:text-3xl">También te puede gustar</h2>
        <ProductGrid category={product.category as Category} exclude={product.id} limit={4} hideEmpty />
      </section>
    )}
    <RecentlyViewed exclude={product.id} />
    </>
  );
}

export default function ProductView() {
  return (
    <section className="mx-auto max-w-6xl px-4 pb-24 pt-4 sm:px-6 md:py-12">
      <Link href="/tienda/" className="-ml-2 mb-4 inline-flex h-11 items-center gap-1 rounded-full px-2 text-brand-ivory/85 hover:text-brand-goldLight md:mb-8">
        <IconBack /> Volver a la tienda
      </Link>
      <Suspense fallback={null}>
        <Detail />
      </Suspense>
    </section>
  );
}
