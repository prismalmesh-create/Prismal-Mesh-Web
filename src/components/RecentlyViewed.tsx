"use client";

import Link from "next/link";
import { useCatalog } from "./CatalogProvider";
import { useSavedLists } from "./SavedListsProvider";
import { formatMXN, type Product } from "@/lib/products";

// Tira horizontal compacta de productos vistos recientemente en este dispositivo.
export default function RecentlyViewed({ exclude }: { exclude?: string }) {
  const { recent } = useSavedLists();
  const { products, status } = useCatalog();
  if (status !== "ready") return null;

  const byId = new Map(products.map((p) => [p.id, p]));
  const list: Product[] = [];
  for (const id of recent) {
    if (id === exclude) continue;
    const p = byId.get(id);
    if (p) list.push(p);
    if (list.length >= 6) break;
  }
  if (list.length === 0) return null;

  return (
    <section className="mt-12 border-t border-brand-gold/20 pt-8" aria-label="Vistos recientemente">
      <h2 className="font-display text-2xl sm:text-3xl">Vistos recientemente</h2>
      <ul className="no-scrollbar -mx-4 mt-4 flex gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        {list.map((p) => (
          <li key={p.id} className="w-36 shrink-0 sm:w-44">
            <Link
              href={`/producto/?id=${encodeURIComponent(p.id)}`}
              className="group block overflow-hidden rounded-xl border border-brand-gold/20 bg-[#151518] transition-colors hover:border-brand-gold/60"
            >
              <div className="aspect-square w-full bg-white p-2">
                {p.images[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={p.images[0]}
                    alt={p.name}
                    loading="lazy"
                    className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src="/logo-mark.png" alt="" className="h-full w-full object-contain p-4 opacity-60" />
                )}
              </div>
              <div className="p-2.5">
                <p className="line-clamp-2 text-xs leading-snug text-brand-ivory/90 group-hover:text-brand-goldLight">
                  {p.name}
                </p>
                <p className="mt-1 font-display text-base text-brand-goldLight">{formatMXN(p.price)}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
