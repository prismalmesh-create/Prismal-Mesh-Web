import Link from "next/link";
import Logo from "./Logo";
import { CONTACT_EMAIL, NAV } from "@/lib/site";

export default function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-brand-gold/20">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-10 text-sm text-brand-ivory/60 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Logo className="h-5 w-5 opacity-80" />
          <span>© {new Date().getFullYear()} Prismal Mesh</span>
        </div>
        <nav aria-label="Pie de página" className="flex flex-wrap gap-6">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="hover:text-brand-goldLight">
              {n.label}
            </Link>
          ))}
        </nav>
        <a href={`mailto:${CONTACT_EMAIL}`} className="break-all hover:text-brand-goldLight">
          {CONTACT_EMAIL}
        </a>
      </div>
    </footer>
  );
}
