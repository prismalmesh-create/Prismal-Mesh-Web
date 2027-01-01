"use client";

import Link from "next/link";
import { useCatalog } from "./CatalogProvider";
import { categories } from "@/lib/site";

const catEmoji: Record<string, string> = { tecnologia: "🎧", belleza: "💄", "estilo-de-vida": "🕯️" };

// Muestra solo categorías que tienen al menos 1 producto activo (evita tarjetas vacías con 0 artículos).
export default function HomeCategories() {
  const { products, status } = useCatalog();

  const visibles =
    status === "ready"
      ? categories.filter((c) => products.some((p) => p.category === c.id))
      : [];

  if (status === "ready" && visibles.length === 0) return null;

  if (status !== "ready") {
    return (
      <section aria-labelledby="cats" className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2 id="cats" className="sr-only">Categorías</h2>
        <div className="grid grid-cols-2 gap-3 sm:gap-6">
          <div className="skeleton h-28 rounded-2xl sm:h-64" />
          <div className="skeleton h-28 rounded-2xl sm:h-64" />
        </div>
      </section>
    );
  }

  const cols = visibles.length === 1 ? "grid-cols-1" : visibles.length === 2 ? "grid-cols-2" : "grid-cols-3";

  return (
    <section aria-labelledby="cats" className="mx-auto max-w-6xl px-4 sm:px-6">
      <h2 id="cats" className="sr-only">Categorías</h2>
      <div className={`grid ${cols} gap-3 sm:gap-6`}>
        {visibles.map((c) => {
          const count = products.filter((p) => p.category === c.id).length;
          return (
            <Link
              key={c.id}
              href={`/tienda/?categoria=${c.id}`}
              className={`group flex min-h-28 flex-col justify-between rounded-2xl p-4 transition-transform duration-300 hover:-translate-y-1 active:scale-[0.98] sm:min-h-0 sm:p-8 ${c.style}`}
            >
              <span className="text-2xl sm:text-3xl" aria-hidden="true">{catEmoji[c.id] ?? "✨"}</span>
              <div>
                <h3 className="mt-2 font-display text-lg leading-tight sm:text-3xl">{c.name}</h3>
                <p className={`mt-2 hidden leading-relaxed sm:block ${c.sub}`}>{c.text}</p>
                <span className="mt-1.5 block text-xs font-medium opacity-80 sm:mt-5 sm:text-sm group-hover:underline">
                  Ver {count} {count === 1 ? "producto" : "productos"} →
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
