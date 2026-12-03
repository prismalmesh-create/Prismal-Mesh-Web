import Link from "next/link";
import PrismMesh from "@/components/PrismMesh";
import ProductGrid from "@/components/ProductGrid";
import { CONTACT_EMAIL, categories, reasons } from "@/lib/site";

export default function Home() {
  return (
    <>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-6 pb-24 pt-10 lg:grid-cols-[1.05fr_1fr] lg:pt-16">
        <div>
          <h1 className="font-display text-5xl leading-[1.05] sm:text-6xl lg:text-7xl">
            Tecnología, belleza y estilo de vida en un solo lugar.
          </h1>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-brand-ivory/70">
            Prismal Mesh es una tienda en línea con productos seleccionados para tu día a día.
          </p>
          <div className="mt-10 flex flex-wrap gap-4">
            <Link
              href="/tienda/"
              className="rounded-sm bg-brand-gold px-6 py-3 font-medium text-brand-black transition-colors hover:bg-brand-goldLight"
            >
              Ver productos
            </Link>
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="rounded-sm border border-brand-gold/50 px-6 py-3 text-brand-ivory transition-colors hover:border-brand-goldLight hover:text-brand-goldLight"
            >
              Escríbenos
            </a>
          </div>
        </div>
        <PrismMesh className="w-full" />
      </section>

      <section className="border-t border-brand-gold/20">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <div className="flex items-end justify-between gap-4">
            <h2 className="font-display text-3xl sm:text-4xl">Productos destacados</h2>
            <Link href="/tienda/" className="text-sm underline underline-offset-4 hover:text-brand-goldLight">Ver todo</Link>
          </div>
          <ProductGrid limit={3} />
        </div>
      </section>

      <section className="border-t border-brand-gold/20">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <h2 className="font-display text-3xl sm:text-4xl">Tres categorías, una sola tienda</h2>
          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {categories.map((c) => (
              <Link
                key={c.id}
                href={`/tienda/?categoria=${c.id}`}
                className={`flex flex-col rounded-sm p-8 transition-opacity hover:opacity-90 ${c.style}`}
              >
                <h3 className="font-display text-3xl">{c.name}</h3>
                <p className={`mt-3 leading-relaxed ${c.sub}`}>{c.text}</p>
                <ul className={`mt-8 divide-y ${c.rule} border-t ${c.rule}`}>
                  {c.items.map((item) => (
                    <li key={item} className="py-3">{item}</li>
                  ))}
                </ul>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-brand-gold/20">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-20 lg:grid-cols-[1fr_2fr]">
          <h2 className="font-display text-3xl sm:text-4xl">Por qué comprar en Prismal Mesh</h2>
          <dl className="divide-y divide-brand-gold/20">
            {reasons.map((r) => (
              <div key={r.title} className="grid gap-2 py-6 first:pt-0 sm:grid-cols-[1fr_1.4fr] sm:gap-8">
                <dt className="font-display text-xl text-brand-goldLight">{r.title}</dt>
                <dd className="max-w-md leading-relaxed text-brand-ivory/70">{r.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </>
  );
}
