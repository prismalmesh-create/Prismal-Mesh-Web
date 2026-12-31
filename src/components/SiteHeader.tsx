"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import Logo from "./Logo";
import { CartButton } from "./CartUI";
import { IconSearch } from "./Icons";
import TextSizeToggle from "./TextSizeToggle";
import { NAV } from "@/lib/site";
import { FREE_SHIPPING_FROM } from "@/lib/products";
import { hayCostoRecogida } from "@/lib/puntos";

// Buscador de la barra superior (computadora y tableta grande).
function HeaderSearch() {
  const router = useRouter();
  const [q, setQ] = useState("");
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        router.push(`/tienda/?q=${encodeURIComponent(q.trim())}`);
      }}
      className="relative hidden lg:block"
    >
      <label htmlFor="buscar-header" className="sr-only">Buscar productos</label>
      <IconSearch className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-brand-ivory/60" />
      <input
        id="buscar-header"
        type="search"
        enterKeyHint="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Buscar productos"
        className="h-11 w-56 rounded-full border border-brand-gold/40 bg-[#17171a] pl-11 pr-4 text-sm text-brand-ivory placeholder:text-brand-ivory/55 transition-[width] focus:w-72 focus:border-brand-gold focus:outline-none focus:ring-2 focus:ring-brand-gold/40 xl:w-64"
      />
    </form>
  );
}

// Barra superior fija. En celular: marca, letra grande y búsqueda (la navegación va en la
// barra inferior, BottomNav). En computadora: navegación completa, buscador y carrito.
export default function SiteHeader() {
  const pathname = usePathname() ?? "/";
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href.replace(/\/$/, "")) ||
      (href === "/tienda/" && pathname.startsWith("/producto"));

  return (
    <header className="sticky top-0 z-30 border-b border-brand-gold/20 bg-brand-black/90 pt-[var(--safe-area-inset-top,env(safe-area-inset-top,0px))] backdrop-blur">
      {/* Aviso: lo más importante para decidir comprar, siempre visible. */}
      <p className="bg-brand-gold px-4 py-1.5 text-center text-xs font-semibold text-brand-black sm:text-sm">
        🏪 Compra en línea y recoge en puntos de recolección
        <span className="hidden sm:inline">{hayCostoRecogida ? ` · gratis desde $${FREE_SHIPPING_FROM}` : " · sin costo"}</span>
        <span className="hidden lg:inline"> · Paga con tarjeta, transferencia o efectivo</span>
      </p>

      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 md:h-[4.5rem]">
        <Link href="/" aria-label="Prismal Mesh, inicio" className="flex min-h-11 shrink-0 items-center gap-2.5">
          <Logo className="h-9 w-9 sm:h-10 sm:w-10" />
          <span className="whitespace-nowrap text-sm font-bold uppercase tracking-[0.18em] sm:tracking-[0.22em]">Prismal Mesh</span>
        </Link>

        <nav aria-label="Principal" className="hidden items-center gap-1 md:flex">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={isActive(n.href) ? "page" : undefined}
              className={`flex h-11 items-center whitespace-nowrap rounded-full px-3 transition-colors lg:px-4 ${
                isActive(n.href) ? "bg-brand-gold/15 text-brand-goldLight" : "text-brand-ivory/85 hover:text-brand-goldLight"
              }`}
            >
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <HeaderSearch />
          <Link
            href="/tienda/?buscar=1"
            aria-label="Buscar productos"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-brand-gold/40 text-brand-ivory lg:hidden"
          >
            <IconSearch />
          </Link>
          <TextSizeToggle />
          <span className="hidden md:block">
            <CartButton />
          </span>
        </div>
      </div>
    </header>
  );
}
