import Link from "next/link";
import { CONTACT_EMAIL, reasons } from "@/lib/site";

export const metadata = {
  title: "Nosotros | Prismal Mesh",
  description: "Conoce Prismal Mesh y por qué seleccionamos cada producto uno por uno.",
};

export default function Nosotros() {
  return (
    <>
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
        <h1 className="font-display text-4xl sm:text-5xl">Nosotros</h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-brand-ivory/80">
          Prismal Mesh es una tienda en línea con productos de tecnología, belleza y estilo de vida
          seleccionados para tu día a día. Preferimos un catálogo corto y bien elegido a cientos de opciones
          que no sabes si valen la pena.
        </p>
      </section>

      <section className="border-t border-brand-gold/20">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1fr_2fr]">
          <h2 className="font-display text-3xl sm:text-4xl">Por qué comprar en Prismal Mesh</h2>
          <dl className="divide-y divide-brand-gold/20">
            {reasons.map((r) => (
              <div key={r.title} className="grid gap-2 py-6 first:pt-0 sm:grid-cols-[1fr_1.4fr] sm:gap-8">
                <dt className="font-display text-xl text-brand-goldLight">{r.title}</dt>
                <dd className="max-w-md leading-relaxed text-brand-ivory/80">{r.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="border-t border-brand-gold/20">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
          <p className="text-brand-ivory/80">
            ¿Dudas? Escríbenos a{" "}
            <a href={`mailto:${CONTACT_EMAIL}`} className="text-brand-goldLight underline underline-offset-4">{CONTACT_EMAIL}</a>{" "}
            o <Link href="/tienda/" className="text-brand-goldLight underline underline-offset-4">explora la tienda</Link>.
          </p>
        </div>
      </section>
    </>
  );
}
