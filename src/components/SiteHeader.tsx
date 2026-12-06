"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Logo from "./Logo";
import { CartButton } from "./CartUI";
import { IconSearch } from "./Icons";
import { NAV } from "@/lib/site";

// Barra superior fija. En celular solo lleva la marca y la búsqueda;
// la navegación está en la barra inferior (BottomNav), al alcance del pulgar.
export default function SiteHeader() {
  const pathname = usePathname() ?? "/";
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href.replace(/\/$/, "")) ||
      (href === "/tienda/" && pathname.startsWith("/producto"));

  return (
    <header className="sticky top-0 z-30 border-b border-brand-gold/20 bg-brand-black/90 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 md:h-20">
        <Link href="/" aria-label="Prismal Mesh, inicio" className="flex min-h-11 items-center gap-2.5">
          <Logo className="h-9 w-9 sm:h-10 sm:w-10" />
          <span className="whitespace-nowrap text-sm font-bold uppercase tracking-[0.18em] sm:tracking-[0.22em]">Prismal Mesh</span>
        </Link>

        <nav aria-label="Principal" className="hidden items-center gap-2 md:flex">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={isActive(n.href) ? "page" : undefined}
              className={`flex h-11 items-center rounded-full px-4 transition-colors ${
                isActive(n.href) ? "bg-brand-gold/15 text-brand-goldLight" : "text-brand-ivory/80 hover:text-brand-goldLight"
              }`}
            >
              {n.label}
            </Link>
          ))}
          <span className="ml-2">
            <CartButton />
          </span>
        </nav>

        <Link
          href="/tienda/?buscar=1"
          aria-label="Buscar productos"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-brand-gold/40 text-brand-ivory md:hidden"
        >
          <IconSearch />
        </Link>
      </div>
    </header>
  );
}
