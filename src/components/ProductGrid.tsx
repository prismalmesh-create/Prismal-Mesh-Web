"use client";

import Link from "next/link";
import { useCart } from "./CartProvider";
import { useCatalog } from "./CatalogProvider";
import { CATEGORY_LABEL, formatMXN, type Category } from "@/lib/products";

const SHADES = ["#C5A059", "#DFC17B", "#9E7B3B"];

// Ilustración provisional para los productos que todavía no tienen foto.
export function Art({ seed }: { seed: number }) {
  const a = SHADES[seed % 3];
  const b = SHADES[(seed + 1) % 3];
  const c = SHADES[(seed + 2) % 3];
  const cut = 30 + ((seed * 13) % 30);
  return (
    <svg viewBox="0 0 100 100" className="aspect-square w-full" aria-hidden="true">
      <rect width="100" height="100" fill="#17171a" />
      <polygon points={`0,100 ${cut},12 100,100`} fill={a} />
      <polygon points={`${cut},12 100,100 100,38`} fill={b} />
      <polygon points={`0,100 ${cut},12 0,44`} fill={c} />
    </svg>
  );
}

export default function ProductGrid({ category, limit }: { category?: Category; limit?: number }) {
  const { add } = useCart();
  const { products, status, reload } = useCatalog();

  if (status === "loading") {
    return <p className="mt-12 text-brand-ivory/70">Cargando productos…</p>;
  }
  if (status === "error") {
    return (
      <div className="mt-12 text-brand-ivory/70">
        <p>No pudimos cargar los productos.</p>
        <button type="button" onClick={reload} className="mt-3 underline underline-offset-4">
          Reintentar
        </button>
      </div>
    );
  }
  const shown = products.filter((p) => !category || p.category === category).slice(0, limit);
  if (shown.length === 0) {
    return <p className="mt-12 text-brand-ivory/70">Pronto tendremos productos disponibles.</p>;
  }

  return (
    <ul className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {shown.map((p, i) => {
        const soldOut = p.stock <= 0;
        return (
          <li key={p.id} className="flex flex-col border border-brand-gold/25">
            <Link href={`/producto/?id=${encodeURIComponent(p.id)}`} aria-label={`Ver ${p.name}`}>
              {p.images[0] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.images[0]} alt={p.name} loading="lazy" className="aspect-square w-full bg-[#17171a] object-cover" />
              ) : (
                <Art seed={i} />
              )}
            </Link>
            <div className="flex flex-1 flex-col p-5">
              <p className="text-sm text-brand-ivory/60">{CATEGORY_LABEL[p.category as Category] ?? p.category}</p>
              <h3 className="mt-1 font-display text-xl">
                <Link href={`/producto/?id=${encodeURIComponent(p.id)}`} className="hover:text-brand-goldLight">{p.name}</Link>
              </h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-brand-ivory/70">{p.description}</p>
              {!soldOut && p.stock <= 3 && (
                <p className="mt-3 text-sm text-brand-goldLight">
                  {p.stock === 1 ? "¡Última pieza!" : `Quedan solo ${p.stock} piezas`}
                </p>
              )}
              <div className="mt-5 flex items-center justify-between gap-3">
                <span className="font-display text-xl text-brand-goldLight">{formatMXN(p.price)}</span>
                <button
                  type="button"
                  disabled={soldOut}
                  onClick={() => add(p.id)}
                  className="rounded-sm bg-brand-gold px-4 py-2 text-sm font-medium text-brand-black transition-colors hover:bg-brand-goldLight disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-brand-gold"
                >
                  {soldOut ? "Agotado" : "Agregar al carrito"}
                </button>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
