"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import ProductGrid from "@/components/ProductGrid";
import { categories } from "@/lib/site";
import type { Category } from "@/lib/products";

function Catalog() {
  const params = useSearchParams();
  const initial = params.get("categoria");
  const [cat, setCat] = useState<Category | undefined>(
    categories.some((c) => c.id === initial) ? (initial as Category) : undefined
  );
  const chip = (active: boolean) =>
    `rounded-sm border px-4 py-2 text-sm transition-colors ${
      active ? "border-brand-gold bg-brand-gold text-brand-black" : "border-brand-gold/40 hover:border-brand-goldLight"
    }`;

  return (
    <>
      <div className="mt-8 flex flex-wrap gap-3" role="group" aria-label="Filtrar por categoría">
        <button type="button" aria-pressed={!cat} onClick={() => setCat(undefined)} className={chip(!cat)}>
          Todo
        </button>
        {categories.map((c) => (
          <button key={c.id} type="button" aria-pressed={cat === c.id} onClick={() => setCat(c.id as Category)} className={chip(cat === c.id)}>
            {c.name}
          </button>
        ))}
      </div>
      <ProductGrid category={cat} />
      <p className="mt-10 text-sm text-brand-ivory/50">
        ¿No encuentras lo que buscas? <Link href="/contacto/" className="underline underline-offset-4 hover:text-brand-goldLight">Escríbenos</Link>.
      </p>
    </>
  );
}

export default function TiendaView() {
  return (
    <section className="mx-auto max-w-6xl px-6 py-16">
      <h1 className="font-display text-4xl sm:text-5xl">Tienda</h1>
      <Suspense fallback={null}>
        <Catalog />
      </Suspense>
    </section>
  );
}
