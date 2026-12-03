"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import Logo from "./Logo";
import { CartButton } from "./CartUI";
import { NAV } from "@/lib/site";

export default function SiteHeader() {
  const pathname = usePathname() ?? "/";
  const [menu, setMenu] = useState(false);
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href.replace(/\/$/, "")) ||
      (href === "/tienda/" && pathname.startsWith("/producto"));

  return (
    <header className="border-b border-brand-gold/20">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Link href="/" aria-label="Prismal Mesh, inicio" className="flex items-center gap-2.5" onClick={() => setMenu(false)}>
          <Logo className="h-9 w-9 sm:h-10 sm:w-10" />
          <span className="hidden whitespace-nowrap text-xs font-bold uppercase min-[430px]:inline tracking-[0.18em] sm:text-sm sm:tracking-[0.22em]">Prismal Mesh</span>
        </Link>

        <nav aria-label="Principal" className="hidden items-center gap-8 text-sm md:flex">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={isActive(n.href) ? "page" : undefined}
              className={isActive(n.href) ? "text-brand-goldLight" : "text-brand-ivory/70 hover:text-brand-goldLight"}
            >
              {n.label}
            </Link>
          ))}
          <CartButton />
        </nav>

        <div className="flex items-center gap-3 md:hidden">
          <CartButton />
          <button
            type="button"
            aria-label={menu ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={menu}
            onClick={() => setMenu((v) => !v)}
            className="rounded-sm border border-brand-gold/50 px-3 py-2 text-sm"
          >
            {menu ? "Cerrar" : "Menú"}
          </button>
        </div>
      </div>

      {menu && (
        <nav aria-label="Principal" className="border-t border-brand-gold/20 px-6 py-4 md:hidden">
          <ul className="flex flex-col gap-4">
            {NAV.map((n) => (
              <li key={n.href}>
                <Link
                  href={n.href}
                  onClick={() => setMenu(false)}
                  aria-current={isActive(n.href) ? "page" : undefined}
                  className={isActive(n.href) ? "text-brand-goldLight" : "text-brand-ivory/80"}
                >
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}
