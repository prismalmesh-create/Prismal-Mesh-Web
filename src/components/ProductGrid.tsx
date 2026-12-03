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

// Emojis (sin la bandera /u para no depender del target de TypeScript).
const EMOJI = /[\u2600-\u27BF\uFE0F\u200D]|\uD83C[\uDC00-\uDFFF]|\uD83D[\uDC00-\uDFFF]|\uD83E[\uDC00-\uDFFF]/g;
const PROMO = /precio especial|lanzamiento|unidades limitadas|oferta|apertura/i;

// Resume la descripción para la tarjeta: quita emojis y viñetas, descarta las frases
// promocionales (se convierten en una etiqueta) y deja una sola frase corta.
export function resumen(text: string, max = 90) {
  const clean = text.replace(EMOJI, "").replace(/[•·]/g, ". ").replace(/\s+/g, " ").trim();
  const parts = (clean.match(/[^.!?]+[.!?]*/g) ?? []).map((x) => x.trim()).filter(Boolean);
  const info = parts.filter((x) => !PROMO.test(x));
  let out = (info[0] ?? parts[0] ?? "").replace(/[.\s]+$/, "");
  if (out.length > max) out = out.slice(0, max).replace(/\s+\S*$/, "") + "…";
  return { text: out, promo: info.length < parts.length };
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

  const badge = "absolute rounded-full px-3 py-1 text-xs font-medium shadow-sm";

  return (
    <ul className="mt-10 grid gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
      {shown.map((p, i) => {
        const soldOut = p.stock <= 0;
        const href = `/producto/?id=${encodeURIComponent(p.id)}`;
        const { text, promo } = resumen(p.description);
        return (
          <li
            key={p.id}
            className="group flex flex-col overflow-hidden rounded-xl border border-brand-gold/20 bg-gradient-to-b from-[#1a1a1e] to-[#121214] transition duration-300 hover:border-brand-gold/60 hover:shadow-[0_12px_40px_-12px_rgba(197,160,89,0.35)] motion-safe:hover:-translate-y-1"
          >
            <Link href={href} aria-label={`Ver ${p.name}`} className="relative block overflow-hidden">
              {p.images[0] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={p.images[0]}
                  alt={p.name}
                  loading="lazy"
                  className={`aspect-square w-full bg-gradient-to-b from-white to-[#efece4] object-contain p-5 transition duration-500 motion-safe:group-hover:scale-105 ${soldOut ? "opacity-50" : ""}`}
                />
              ) : (
                <Art seed={i} />
              )}
              <span className={`${badge} left-3 top-3 bg-brand-black/85 text-brand-goldLight backdrop-blur`}>
                {CATEGORY_LABEL[p.category as Category] ?? p.category}
              </span>
              {soldOut ? (
                <span className={`${badge} right-3 top-3 bg-brand-ivory text-brand-black`}>Agotado</span>
              ) : promo ? (
                <span className={`${badge} right-3 top-3 bg-brand-gold text-brand-black`}>Lanzamiento</span>
              ) : null}
              {!soldOut && p.stock <= 3 && (
                <span className={`${badge} bottom-3 left-3 bg-brand-black/85 text-brand-goldLight backdrop-blur`}>
                  {p.stock === 1 ? "¡Última pieza!" : `Quedan ${p.stock}`}
                </span>
              )}
            </Link>

            <div className="flex flex-1 flex-col p-5">
              <h3 className="line-clamp-2 font-display text-lg leading-snug">
                <Link href={href} className="transition-colors hover:text-brand-goldLight">
                  {p.name}
                </Link>
              </h3>
              {text && <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-brand-ivory/60">{text}</p>}

              <div className="mt-auto flex items-end justify-between gap-3 pt-5">
                <span className="font-display text-2xl text-brand-goldLight">{formatMXN(p.price)}</span>
                <button
                  type="button"
                  disabled={soldOut}
                  onClick={() => add(p.id)}
                  aria-label={soldOut ? `${p.name} agotado` : `Agregar ${p.name} al carrito`}
                  className="flex items-center gap-1.5 rounded-full bg-brand-gold px-4 py-2 text-sm font-medium text-brand-black transition-colors hover:bg-brand-goldLight disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-brand-gold"
                >
                  <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor" aria-hidden="true">
                    <path d="M10 3a1 1 0 0 1 1 1v5h5a1 1 0 1 1 0 2h-5v5a1 1 0 1 1-2 0v-5H4a1 1 0 1 1 0-2h5V4a1 1 0 0 1 1-1Z" />
                  </svg>
                  {soldOut ? "Agotado" : "Agregar"}
                </button>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
