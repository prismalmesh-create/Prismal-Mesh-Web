"use client";

import { useCart } from "./CartProvider";
import { CATEGORY_LABEL, PRODUCTS, formatMXN } from "@/lib/products";

const SHADES = ["#C5A059", "#DFC17B", "#9E7B3B"];

// Ilustración provisional: tres facetas del prisma, distintas por producto.
function Art({ seed }: { seed: number }) {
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

export default function ProductGrid() {
  const { add } = useCart();
  return (
    <ul className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {PRODUCTS.map((p, i) => (
        <li key={p.id} className="flex flex-col border border-brand-gold/25">
          <Art seed={i} />
          <div className="flex flex-1 flex-col p-5">
            <p className="text-sm text-brand-ivory/60">{CATEGORY_LABEL[p.category]}</p>
            <h3 className="mt-1 font-display text-xl">{p.name}</h3>
            <p className="mt-2 flex-1 text-sm leading-relaxed text-brand-ivory/70">{p.description}</p>
            <div className="mt-5 flex items-center justify-between gap-3">
              <span className="font-display text-xl text-brand-goldLight">{formatMXN(p.price)}</span>
              <button
                type="button"
                onClick={() => add(p.id)}
                className="rounded-sm bg-brand-gold px-4 py-2 text-sm font-medium text-brand-black transition-colors hover:bg-brand-goldLight"
              >
                Agregar al carrito
              </button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
