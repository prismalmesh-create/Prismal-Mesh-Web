"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useCart } from "@/components/CartProvider";
import { useCatalog } from "@/components/CatalogProvider";
import Gallery from "@/components/Gallery";
import { parseDescripcion } from "@/lib/descripcion";
import { ZONA_TEXTO } from "@/lib/zona";
import { CATEGORY_LABEL, formatMXN, type Category } from "@/lib/products";

function Detail() {
  const id = useSearchParams().get("id");
  const { add } = useCart();
  const { products, status, reload } = useCatalog();
  const product = products.find((p) => p.id === id);
  const index = Math.max(0, products.findIndex((p) => p.id === id));

  if (status === "loading") return <p className="text-brand-ivory/70">Cargando producto…</p>;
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
  const { promo, intro, puntos } = parseDescripcion(product.description);
  return (
    <div className="grid gap-10 md:grid-cols-[1.1fr_1fr] md:gap-14">
      <div className="md:sticky md:top-24 md:self-start">
        <Gallery images={product.images} name={product.name} seed={index} />
      </div>
      <div>
        <span className="inline-block rounded-full border border-brand-gold/40 px-3 py-1 text-xs text-brand-goldLight">
          {CATEGORY_LABEL[product.category as Category] ?? product.category}
        </span>
        <h1 className="mt-4 font-display text-3xl leading-tight sm:text-4xl">{product.name}</h1>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <p className="font-display text-4xl text-brand-goldLight">{formatMXN(product.price)}</p>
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
        {intro && <p className="mt-5 whitespace-pre-line leading-relaxed text-brand-ivory/80">{intro}</p>}
        {puntos.length > 0 && (
          <ul className="mt-5 space-y-2.5">
            {puntos.map((t) => (
              <li key={t} className="flex gap-3 text-sm leading-relaxed text-brand-ivory/75">
                <svg viewBox="0 0 20 20" className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m4 10.5 4 4 8-9" />
                </svg>
                <span>{t}</span>
              </li>
            ))}
          </ul>
        )}

        <button
          type="button"
          disabled={soldOut}
          onClick={() => add(product.id)}
          className="mt-8 w-full rounded-full bg-brand-gold px-6 py-4 text-lg font-medium text-brand-black transition-colors hover:bg-brand-goldLight disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-brand-gold sm:w-auto sm:px-12"
        >
          {soldOut ? "Agotado" : "Agregar al carrito"}
        </button>
        <p className="mt-4 text-sm text-brand-ivory/55">Entregamos en {ZONA_TEXTO}, Puebla.</p>
      </div>
    </div>
  );
}

export default function ProductView() {
  return (
    <section className="mx-auto max-w-6xl px-6 py-12">
      <Link href="/tienda/" className="mb-8 inline-block text-sm text-brand-ivory/70 underline underline-offset-4 hover:text-brand-goldLight">
        ← Volver a la tienda
      </Link>
      <Suspense fallback={null}>
        <Detail />
      </Suspense>
    </section>
  );
}
