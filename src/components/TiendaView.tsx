"use client";

import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import ProductGrid, { filtrar, type Orden } from "@/components/ProductGrid";
import { useCatalog } from "@/components/CatalogProvider";
import { useSavedLists } from "@/components/SavedListsProvider";
import RecentlyViewed from "@/components/RecentlyViewed";
import { IconClose, IconHeart, IconSearch } from "@/components/Icons";
import { categories } from "@/lib/site";
import type { Category } from "@/lib/products";

function Catalog() {
  const params = useSearchParams();
  const initial = params.get("categoria");
  const wantsSearch = params.get("buscar");
  const wantsFavs = params.get("favoritos") === "1";
  const [cat, setCat] = useState<Category | undefined>(
    categories.some((c) => c.id === initial) ? (initial as Category) : undefined
  );
  const [onlyFavs, setOnlyFavs] = useState(wantsFavs);
  const qParam = params.get("q") ?? "";
  const [q, setQ] = useState(qParam);
  const [orden, setOrden] = useState<Orden>("recomendados");
  const inputRef = useRef<HTMLInputElement>(null);
  const { products, status } = useCatalog();
  const { favorites } = useSavedLists();

  // Sincroniza categoría cuando cambia el enlace (p. ej. al cambiar de categoría desde otra ruta).
  useEffect(() => {
    if (wantsFavs) {
      setOnlyFavs(true);
      setCat(undefined);
    } else if (initial && categories.some((c) => c.id === initial)) {
      setOnlyFavs(false);
      setCat(initial as Category);
    } else if (!qParam) {
      setCat(undefined);
    }
  }, [initial, qParam, wantsFavs]);

  // Búsqueda hecha desde la barra superior (computadora).
  useEffect(() => {
    if (qParam) {
      setQ(qParam);
      setCat(undefined);
      setOnlyFavs(false);
    }
  }, [qParam]);

  // Desde la lupa de la barra superior se llega con el buscador ya activo.
  useEffect(() => {
    if (wantsSearch) inputRef.current?.focus();
  }, [wantsSearch]);

  const chip = (active: boolean) =>
    `flex h-11 shrink-0 items-center gap-1.5 rounded-full border px-5 text-sm font-medium transition-colors ${
      active ? "border-brand-gold bg-brand-gold text-brand-black" : "border-brand-gold/40 text-brand-ivory/90 hover:border-brand-goldLight"
    }`;

  const total = status === "ready" ? filtrar(products, cat, q, orden, undefined, onlyFavs ? favorites : undefined).length : null;
  const cuenta = (c?: Category) => (status === "ready" ? filtrar(products, c).length : null);
  const n = (c?: Category) => {
    const k = cuenta(c);
    return k === null ? null : <span className="ml-0.5 opacity-70">({k})</span>;
  };
  const clearAll = () => {
    setQ("");
    setCat(undefined);
    setOnlyFavs(false);
  };

  return (
    <>
      <form role="search" onSubmit={(e) => (e.preventDefault(), inputRef.current?.blur())} className="relative mt-5 max-w-2xl">
        <IconSearch className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-brand-ivory/60" />
        <label htmlFor="buscar" className="sr-only">Buscar productos</label>
        <input
          ref={inputRef}
          id="buscar"
          type="search"
          enterKeyHint="search"
          placeholder="¿Qué estás buscando?"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="h-12 w-full rounded-full border border-brand-gold/40 bg-[#17171a] pl-12 pr-12 text-base text-brand-ivory placeholder:text-brand-ivory/50 focus:border-brand-gold focus:outline-none focus:ring-2 focus:ring-brand-gold/40 [&::-webkit-search-cancel-button]:hidden"
        />
        {q && (
          <button
            type="button"
            onClick={() => setQ("")}
            aria-label="Borrar búsqueda"
            className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-brand-ivory/70"
          >
            <IconClose className="h-5 w-5" />
          </button>
        )}
      </form>

      <div
        className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0"
        role="group"
        aria-label="Filtrar por categoría"
      >
        <button
          type="button"
          aria-pressed={!cat && !onlyFavs}
          onClick={() => {
            setCat(undefined);
            setOnlyFavs(false);
          }}
          className={chip(!cat && !onlyFavs)}
        >
          Todo{n()}
        </button>
        <button
          type="button"
          aria-pressed={onlyFavs}
          onClick={() => {
            setOnlyFavs((v) => !v);
            setCat(undefined);
          }}
          className={chip(onlyFavs)}
        >
          <IconHeart filled={onlyFavs} className={`h-4 w-4 ${onlyFavs ? "text-brand-black" : "text-rose-400"}`} />
          Favoritos
          {favorites.length > 0 && <span className="ml-0.5 opacity-75">({favorites.length})</span>}
        </button>
        {categories
          .filter((c) => status !== "ready" || cat === c.id || (cuenta(c.id as Category) ?? 0) > 0)
          .map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={!onlyFavs && cat === c.id}
              onClick={() => {
                setOnlyFavs(false);
                setCat(c.id as Category);
              }}
              className={chip(!onlyFavs && cat === c.id)}
            >
              {c.name}
              {n(c.id as Category)}
            </button>
          ))}
      </div>

      <div className="mt-4 flex min-h-11 flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-brand-ivory/75" aria-live="polite">
          {total === null ? "" : `${total} ${total === 1 ? "producto" : "productos"}`}
          {onlyFavs ? " en favoritos" : ""}
          {q.trim() && total !== null ? ` para “${q.trim()}”` : ""}
        </p>
        <label className="flex items-center gap-2 text-sm text-brand-ivory/75">
          Ordenar:
          <select
            value={orden}
            onChange={(e) => setOrden(e.target.value as Orden)}
            className="h-11 rounded-full border border-brand-gold/40 bg-[#17171a] px-4 text-sm text-brand-ivory focus:border-brand-gold focus:outline-none"
          >
            <option value="recomendados">Recomendados</option>
            <option value="precio-asc">Precio: menor a mayor</option>
            <option value="precio-desc">Precio: mayor a menor</option>
          </select>
        </label>
      </div>

      <ProductGrid
        category={cat}
        query={q}
        orden={orden}
        onlyIds={onlyFavs ? favorites : undefined}
        emptyTitle={onlyFavs && !q.trim() ? "Todavía no guardas favoritos." : undefined}
        emptyHint={onlyFavs && !q.trim() ? "Toca el corazón en cualquier producto para tenerlo a la mano." : undefined}
        onClear={clearAll}
      />
      {!q.trim() && !onlyFavs && <RecentlyViewed />}
      <p className="mt-10 text-center text-sm text-brand-ivory/70 sm:text-left">
        ¿No encuentras lo que buscas?{" "}
        <Link href="/contacto/" className="inline-block py-2 font-medium text-brand-goldLight underline underline-offset-4">
          Escríbenos
        </Link>
      </p>
    </>
  );
}

export default function TiendaView() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-14">
      <h1 className="font-display text-3xl sm:text-5xl">Tienda</h1>
      <Suspense fallback={null}>
        <Catalog />
      </Suspense>
    </section>
  );
}
