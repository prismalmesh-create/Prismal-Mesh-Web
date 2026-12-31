"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useCart } from "./CartProvider";
import { IconCart, IconHome, IconMail, IconPackage, IconStore } from "./Icons";

// Barra inferior para celular y para la app: los botones quedan al alcance del pulgar.
export default function BottomNav() {
  const pathname = usePathname() ?? "/";
  const { count, setOpen } = useCart();
  const [bump, setBump] = useState(false);
  const prev = useRef(count);

  // Pequeño "salto" del contador cuando se agrega algo.
  useEffect(() => {
    if (count > prev.current) {
      setBump(true);
      const t = setTimeout(() => setBump(false), 400);
      prev.current = count;
      return () => clearTimeout(t);
    }
    prev.current = count;
  }, [count]);

  const active = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href.replace(/\/$/, "")) || (href === "/tienda/" && pathname.startsWith("/producto"));

  const item = (on: boolean) =>
    `flex h-full flex-1 flex-col items-center justify-center gap-0.5 text-xs transition-colors ${
      on ? "text-brand-goldLight" : "text-brand-ivory/75"
    }`;

  const link = (href: string, label: string, Icon: typeof IconHome) => {
    const on = active(href);
    return (
      <Link href={href} aria-current={on ? "page" : undefined} className={item(on)}>
        <span className={`flex h-7 w-12 items-center justify-center rounded-full ${on ? "bg-brand-gold/15" : ""}`}>
          <Icon className="h-6 w-6" />
        </span>
        <span className={on ? "font-semibold" : ""}>{label}</span>
      </Link>
    );
  };

  return (
    <nav
      aria-label="Navegación principal"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-brand-gold/25 bg-brand-black/95 pb-[var(--safe-area-inset-bottom,env(safe-area-inset-bottom,0px))] backdrop-blur md:hidden"
    >
      <div className="mx-auto flex h-16 max-w-lg items-stretch">
        {link("/", "Inicio", IconHome)}
        {link("/tienda/", "Tienda", IconStore)}
        <button type="button" onClick={() => setOpen(true)} className={item(false)} aria-label={`Carrito, ${count} ${count === 1 ? "producto" : "productos"}`}>
          <span className="relative flex h-7 w-12 items-center justify-center">
            <IconCart className="h-6 w-6" />
            {count > 0 && (
              <span
                className={`absolute -top-1 right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-gold px-1 text-[0.6875rem] font-bold text-brand-black ${bump ? "pop" : ""}`}
              >
                {count}
              </span>
            )}
          </span>
          <span>Carrito</span>
        </button>
        {link("/pedidos/", "Compras", IconPackage)}
        {link("/contacto/", "Contacto", IconMail)}
      </div>
    </nav>
  );
}
