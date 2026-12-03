import Link from "next/link";
import { LogoFull } from "./Logo";
import { ZONA_TEXTO, ESTADO } from "@/lib/zona";
import { CONTACT_EMAIL, NAV } from "@/lib/site";

export default function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-brand-gold/20">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14 sm:grid-cols-[auto_1fr_1fr] sm:gap-16">
        <LogoFull tone="dark" className="h-32 w-auto" />
        <nav aria-label="Pie de página">
          <p className="text-sm uppercase tracking-[0.2em] text-brand-gold">Navegación</p>
          <ul className="mt-4 space-y-2 text-brand-ivory/70">
            {NAV.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="hover:text-brand-goldLight">{n.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <p className="text-sm uppercase tracking-[0.2em] text-brand-gold">Contacto</p>
          <a href={`mailto:${CONTACT_EMAIL}`} className="mt-4 block break-all text-brand-ivory/70 hover:text-brand-goldLight">
            {CONTACT_EMAIL}
          </a>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-brand-ivory/50">
            Entregas en {ZONA_TEXTO}, {ESTADO}.
          </p>
        </div>
      </div>
      <div className="border-t border-brand-gold/10">
        <p className="mx-auto max-w-6xl px-6 py-5 text-sm text-brand-ivory/40">© {new Date().getFullYear()} Prismal Mesh</p>
      </div>
    </footer>
  );
}
