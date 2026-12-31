"use client";

import Link from "next/link";
import { useCart } from "./CartProvider";
import { useCatalog } from "./CatalogProvider";
import { useSavedLists } from "./SavedListsProvider";
import { CATEGORY_LABEL, discountPercent, formatMXN, type Category, type Product } from "@/lib/products";
import { resumen } from "@/lib/descripcion";
import { normalizar } from "@/lib/text";
import { IconHeart, IconPlus } from "./Icons";

export { normalizar };

// Imagen provisional para los productos que todavía no tienen foto: la marca de Prismal Mesh.
export function Art({ seed }: { seed: number }) {
  void seed;
  return (
    <div className="flex aspect-square w-full items-center justify-center bg-[#17171a]" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-mark.png" alt="" className="h-1/2 w-1/2 object-contain opacity-60" />
    </div>
  );
}

export type Orden = "recomendados" | "precio-asc" | "precio-desc";

export function filtrar(
  products: Product[],
  category?: Category,
  query?: string,
  orden: Orden = "recomendados",
  exclude?: string,
  onlyIds?: string[],
) {
  const q = normalizar(query?.trim() ?? "");
  const allowed = onlyIds ? new Set(onlyIds) : null;
  const out = products.filter(
    (p) =>
      p.id !== exclude &&
      (!allowed || allowed.has(p.id)) &&
      (!category || p.category === category) &&
      (!q || normalizar(`${p.name} ${p.description}`).includes(q))
  );
  // Los agotados siempre al final, para que lo disponible se vea primero.
  const disponible = (p: Product) => (p.stock > 0 ? 0 : 1);
  return out
    .map((p, i) => ({ p, i }))
    .sort(
      (a, b) =>
        disponible(a.p) - disponible(b.p) ||
        (orden === "precio-asc" ? a.p.price - b.p.price : orden === "precio-desc" ? b.p.price - a.p.price : a.i - b.i)
    )
    .map((x) => x.p);
}

const GRID = "grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4";

function Skeleton({ n }: { n: number }) {
  return (
    <ul className={`mt-6 sm:mt-10 ${GRID}`} aria-label="Cargando productos" aria-busy="true">
      {Array.from({ length: n }, (_, i) => (
        <li key={i} className="overflow-hidden rounded-2xl border border-brand-gold/10">
          <div className="skeleton aspect-square" />
          <div className="space-y-2 p-3 sm:p-5">
            <div className="skeleton h-4 w-4/5 rounded" />
            <div className="skeleton h-4 w-2/5 rounded" />
            <div className="skeleton mt-3 h-11 rounded-full" />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function ProductGrid({
  category,
  limit,
  query,
  orden,
  exclude,
  onlyIds,
  emptyTitle,
  emptyHint,
  onClear,
  hideEmpty,
}: {
  category?: Category;
  limit?: number;
  query?: string;
  orden?: Orden;
  exclude?: string;
  onlyIds?: string[];
  emptyTitle?: string;
  emptyHint?: string;
  onClear?: () => void;
  hideEmpty?: boolean;
}) {
  const { add, items } = useCart();
  const { products, status, reload } = useCatalog();
  const { isFavorite, toggleFavorite } = useSavedLists();

  if (status === "loading") return <Skeleton n={limit ?? 4} />;
  if (status === "error") {
    return (
      <div className="mt-10 rounded-2xl border border-brand-gold/25 p-6 text-center text-brand-ivory/80">
        <p className="text-lg">No pudimos cargar los productos.</p>
        <p className="mt-1 text-sm text-brand-ivory/70">Revisa tu conexión a internet.</p>
        <button type="button" onClick={reload} className="mt-4 h-12 rounded-full bg-brand-gold px-8 font-medium text-brand-black">
          Reintentar
        </button>
      </div>
    );
  }
  const shown = filtrar(products, category, query, orden, exclude, onlyIds).slice(0, limit);
  if (shown.length === 0) {
    if (hideEmpty) return null;
    return (
      <div className="mt-10 rounded-2xl border border-dashed border-brand-gold/30 p-8 text-center">
        <p className="text-lg text-brand-ivory/90">
          {emptyTitle ?? (query ? `No encontramos productos con “${query.trim()}”.` : "Pronto tendremos productos en esta categoría.")}
        </p>
        <p className="mt-1 text-sm text-brand-ivory/70">
          {emptyHint ?? "Prueba con otra palabra o revisa otra categoría."}
        </p>
        {onClear && (
          <button type="button" onClick={onClear} className="mt-4 h-12 rounded-full border border-brand-gold/60 px-6 text-brand-goldLight">
            Ver todos los productos
          </button>
        )}
      </div>
    );
  }

  const badge = "absolute rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold shadow-sm sm:px-3 sm:py-1 sm:text-xs";

  return (
    <ul className={`mt-6 sm:mt-10 ${GRID}`}>
      {shown.map((p, i) => {
        const soldOut = p.stock <= 0;
        const href = `/producto/?id=${encodeURIComponent(p.id)}`;
        const { text, promo } = resumen(p.description);
        const inCart = items.find((it) => it.product.id === p.id)?.qty ?? 0;
        const pct = discountPercent(p.price, p.compareAtPrice);
        const fav = isFavorite(p.id);
        return (
          <li
            key={p.id}
            className="group flex flex-col overflow-hidden rounded-2xl border border-brand-gold/20 bg-gradient-to-b from-[#1a1a1e] to-[#121214] transition duration-300 hover:border-brand-gold/60 hover:shadow-[0_12px_40px_-12px_rgba(197,160,89,0.35)] motion-safe:hover:-translate-y-1"
          >
            <div className="relative overflow-hidden">
              <Link href={href} aria-label={`Ver ${p.name}`} className="block">
                {p.images[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={p.images[0]}
                    alt={p.name}
                    loading="lazy"
                    className={`aspect-square w-full bg-gradient-to-b from-white to-[#efece4] object-contain p-3 transition duration-500 motion-safe:group-hover:scale-105 sm:p-5 ${soldOut ? "opacity-50" : ""}`}
                  />
                ) : (
                  <Art seed={i} />
                )}
                <span className={`${badge} left-3 top-3 hidden bg-brand-black/85 text-brand-goldLight backdrop-blur sm:inline`}>
                  {CATEGORY_LABEL[p.category as Category] ?? p.category}
                </span>
                {soldOut ? (
                  <span className={`${badge} right-2 top-2 bg-brand-ivory text-brand-black sm:right-3 sm:top-3`}>Agotado</span>
                ) : pct > 0 ? (
                  <span className={`${badge} right-2 top-2 bg-green-600 text-white sm:right-3 sm:top-3`}>-{pct}%</span>
                ) : promo ? (
                  <span className={`${badge} right-2 top-2 bg-brand-gold text-brand-black sm:right-3 sm:top-3`}>🔥 Lanzamiento</span>
                ) : null}
                {!soldOut && p.stock <= 3 && (
                  <span className={`${badge} bottom-2 left-2 bg-brand-black/85 text-brand-goldLight backdrop-blur sm:bottom-3 sm:left-3`}>
                    {p.stock === 1 ? "¡Última pieza!" : `Quedan ${p.stock}`}
                  </span>
                )}
              </Link>
              <button
                type="button"
                onClick={() => toggleFavorite(p.id)}
                aria-pressed={fav}
                aria-label={fav ? `Quitar ${p.name} de favoritos` : `Guardar ${p.name} en favoritos`}
                className={`absolute bottom-2 right-2 flex h-9 w-9 items-center justify-center rounded-full backdrop-blur transition active:scale-90 sm:bottom-3 sm:right-3 sm:h-10 sm:w-10 ${
                  fav
                    ? "bg-brand-black/90 text-rose-400 ring-1 ring-rose-400/50"
                    : "bg-brand-black/70 text-brand-ivory/85 hover:text-brand-goldLight"
                }`}
              >
                <IconHeart filled={fav} className="h-4 w-4 sm:h-5 sm:w-5" />
              </button>
            </div>

            <div className="flex flex-1 flex-col p-3 sm:p-4">
              <h3 className="line-clamp-2 text-[0.9375rem] font-medium leading-snug sm:font-display sm:text-lg sm:font-normal">
                <Link href={href} className="transition-colors hover:text-brand-goldLight">
                  {p.name}
                </Link>
              </h3>
              {text && <p className="mt-2 hidden line-clamp-2 text-sm leading-relaxed text-brand-ivory/70 sm:block">{text}</p>}

              <div className="mt-auto pt-3 sm:pt-4">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-display text-xl text-brand-goldLight sm:text-2xl">{formatMXN(p.price)}</span>
                  {p.compareAtPrice && p.compareAtPrice > p.price && (
                    <span className="text-xs text-brand-ivory/45 line-through sm:text-sm">
                      {formatMXN(p.compareAtPrice)}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  disabled={soldOut}
                  onClick={() => add(p.id)}
                  aria-label={soldOut ? `${p.name} agotado` : `Agregar ${p.name} al carrito`}
                  className="mt-2 flex h-11 w-full items-center justify-center gap-1.5 rounded-full bg-brand-gold px-4 text-sm font-semibold text-brand-black transition active:scale-95 hover:bg-brand-goldLight disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-brand-gold sm:h-12 sm:text-base"
                >
                  {soldOut ? (
                    "Agotado"
                  ) : (
                    <>
                      <IconPlus className="h-4 w-4" />
                      {inCart > 0 ? `Agregar (${inCart})` : "Agregar"}<span className="hidden sm:inline">{inCart > 0 ? "" : " al carrito"}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
