import Link from "next/link";
import { LogoFull } from "./Logo";
import { ESTADO, LUGARES_TEXTO } from "@/lib/puntos";
import { CONTACT_EMAIL, NAV } from "@/lib/site";

export default function SiteFooter() {
  return (
    <footer className="mt-12 border-t sm:mt-24 border-brand-gold/20">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 sm:py-14 sm:grid-cols-[auto_1fr_1fr] sm:gap-16">
        <LogoFull tone="dark" className="h-24 w-auto sm:h-32" />
        <nav aria-label="Pie de página">
          <p className="text-sm uppercase tracking-[0.2em] text-brand-gold">Navegación</p>
          <ul className="mt-3 text-brand-ivory/80">
            {NAV.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="inline-flex min-h-11 items-center hover:text-brand-goldLight">{n.label}</Link>
              </li>
            ))}
            <li>
              <Link href="/nosotros/" className="inline-flex min-h-11 items-center hover:text-brand-goldLight">Nosotros</Link>
            </li>
            <li>
              <Link href="/contacto/#preguntas" className="inline-flex min-h-11 items-center hover:text-brand-goldLight">Preguntas frecuentes</Link>
            </li>
            <li>
              <Link href="/devoluciones/" className="inline-flex min-h-11 items-center hover:text-brand-goldLight">Cambios y devoluciones</Link>
            </li>
            <li>
              <Link href="/privacidad/" className="inline-flex min-h-11 items-center hover:text-brand-goldLight">Aviso de privacidad</Link>
            </li>
          </ul>
        </nav>
        <div>
          <p className="text-sm uppercase tracking-[0.2em] text-brand-gold">Contacto</p>
          <a href={`mailto:${CONTACT_EMAIL}`} className="mt-3 flex min-h-11 items-center break-all text-brand-ivory/80 hover:text-brand-goldLight">
            {CONTACT_EMAIL}
          </a>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-brand-ivory/70">
            Recoge tu pedido en nuestros puntos de recolección ({LUGARES_TEXTO}, {ESTADO}).
          </p>
        </div>
      </div>
      <div className="border-t border-brand-gold/10">
        <p className="mx-auto max-w-6xl px-4 py-5 text-sm text-brand-ivory/60 sm:px-6">© 2027 Prismal Mesh</p>
      </div>
    </footer>
  );
}
