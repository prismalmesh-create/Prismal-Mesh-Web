"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useCart } from "@/components/CartProvider";
import { useCatalog } from "@/components/CatalogProvider";
import { Art } from "@/components/ProductGrid";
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
  return (
    <div className="grid gap-10 md:grid-cols-2">
      <div className="space-y-4">
        {product.images.length > 0 ? (
          product.images.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={src} src={src} alt={i === 0 ? product.name : `${product.name}, foto ${i + 1}`} className="aspect-square w-full border border-brand-gold/25 bg-[#17171a] object-cover" />
          ))
        ) : (
          <Art seed={index} />
        )}
      </div>
      <div>
        <p className="text-sm text-brand-ivory/60">{CATEGORY_LABEL[product.category as Category] ?? product.category}</p>
        <h1 className="mt-1 font-display text-4xl">{product.name}</h1>
        <p className="mt-4 font-display text-3xl text-brand-goldLight">{formatMXN(product.price)}</p>
        <p className="mt-6 whitespace-pre-line leading-relaxed text-brand-ivory/70">{product.description}</p>
        {!soldOut && product.stock <= 3 && (
          <p className="mt-4 text-sm text-brand-goldLight">
            {product.stock === 1 ? "¡Última pieza!" : `Quedan solo ${product.stock} piezas`}
          </p>
        )}
        <button
          type="button"
          disabled={soldOut}
          onClick={() => add(product.id)}
          className="mt-8 rounded-sm bg-brand-gold px-6 py-3 font-medium text-brand-black transition-colors hover:bg-brand-goldLight disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-brand-gold"
        >
          {soldOut ? "Agotado" : "Agregar al carrito"}
        </button>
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
