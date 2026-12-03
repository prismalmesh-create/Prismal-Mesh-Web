import Link from "next/link";
import ProductGrid from "@/components/ProductGrid";
import { LogoFull } from "@/components/Logo";
import { CONTACT_EMAIL, categories, reasons } from "@/lib/site";
import { FREE_SHIPPING_FROM, SHIPPING_FEE } from "@/lib/products";
import { ESTADO, ZONA_TEXTO } from "@/lib/zona";

const benefits = [
  { title: "Pago seguro", text: "Con tarjeta, transferencia o efectivo mediante Mercado Pago." },
  { title: "Entrega local", text: `En ${ZONA_TEXTO}, ${ESTADO}.` },
  { title: `Envío gratis desde $${FREE_SHIPPING_FROM}`, text: `En compras menores, el envío cuesta $${SHIPPING_FEE}.` },
];

export default function Home() {
  return (
    <>
      {/* Portada */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-6 pb-20 pt-12 lg:grid-cols-[1.1fr_1fr] lg:pb-28 lg:pt-20">
          <div className="order-2 lg:order-1">
            <p className="text-sm font-medium uppercase tracking-[0.25em] text-brand-gold">Tienda en línea</p>
            <h1 className="mt-5 font-display text-5xl leading-[1.05] sm:text-6xl lg:text-7xl">
              Tecnología, belleza y estilo de vida en un solo lugar.
            </h1>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-brand-ivory/70">
              Productos seleccionados para tu día a día, con información clara y atención de una persona real.
            </p>
            <div className="mt-10 flex flex-wrap gap-4">
              <Link
                href="/tienda/"
                className="rounded-sm bg-brand-gold px-7 py-3.5 font-medium text-brand-black transition-colors hover:bg-brand-goldLight"
              >
                Ver la tienda
              </Link>
              <Link
                href="/nosotros/"
                className="rounded-sm border border-brand-gold/50 px-7 py-3.5 text-brand-ivory transition-colors hover:border-brand-goldLight hover:text-brand-goldLight"
              >
                Conócenos
              </Link>
            </div>
          </div>

          <div className="relative order-1 mx-auto w-full max-w-[15rem] sm:max-w-[20rem] lg:order-2 lg:max-w-md">
            <div className="hero-glow absolute -inset-10 sm:-inset-16" aria-hidden="true" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-mark.png"
              alt="Prismal Mesh"
              width={640}
              height={694}
              className="float-slow relative w-full drop-shadow-[0_10px_40px_rgba(197,160,89,0.25)]"
            />
          </div>
        </div>
      </section>

      {/* Beneficios */}
      <section className="border-y border-brand-gold/20 bg-brand-gold/[0.04]">
        <ul className="mx-auto grid max-w-6xl divide-brand-gold/20 px-6 sm:grid-cols-3 sm:divide-x">
          {benefits.map((b) => (
            <li key={b.title} className="py-7 sm:px-8 sm:first:pl-0 sm:last:pr-0">
              <p className="font-display text-xl text-brand-goldLight">{b.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-brand-ivory/65">{b.text}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* Categorías */}
      <section>
        <div className="mx-auto max-w-6xl px-6 py-20 sm:py-24">
          <p className="text-sm font-medium uppercase tracking-[0.25em] text-brand-gold">Categorías</p>
          <h2 className="mt-3 font-display text-3xl sm:text-4xl">Tres categorías, una sola tienda</h2>
          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {categories.map((c, i) => (
              <Link
                key={c.id}
                href={`/tienda/?categoria=${c.id}`}
                className={`group flex flex-col rounded-sm p-8 transition-transform duration-300 hover:-translate-y-1 ${c.style}`}
              >
                <span className="font-display text-sm opacity-60">0{i + 1}</span>
                <h3 className="mt-2 font-display text-3xl">{c.name}</h3>
                <p className={`mt-3 leading-relaxed ${c.sub}`}>{c.text}</p>
                <ul className={`mt-8 flex-1 divide-y ${c.rule} border-t ${c.rule}`}>
                  {c.items.map((item) => (
                    <li key={item} className="py-3">{item}</li>
                  ))}
                </ul>
                <span className="mt-8 text-sm font-medium underline-offset-4 group-hover:underline">Ver productos →</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Destacados */}
      <section className="border-t border-brand-gold/20">
        <div className="mx-auto max-w-6xl px-6 py-20 sm:py-24">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-sm font-medium uppercase tracking-[0.25em] text-brand-gold">Selección</p>
              <h2 className="mt-3 font-display text-3xl sm:text-4xl">Productos destacados</h2>
            </div>
            <Link href="/tienda/" className="shrink-0 text-sm underline underline-offset-4 hover:text-brand-goldLight">
              Ver todo
            </Link>
          </div>
          <ProductGrid limit={3} />
        </div>
      </section>

      {/* Por qué */}
      <section className="border-t border-brand-gold/20">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-20 sm:py-24 lg:grid-cols-[1fr_2fr]">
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

      {/* Cierre */}
      <section className="bg-brand-ivory text-brand-black">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-6 py-16 sm:py-20 md:grid-cols-[auto_1fr] md:gap-16">
          <LogoFull tone="light" className="mx-auto h-44 w-auto md:mx-0 md:h-56" />
          <div>
            <h2 className="font-display text-3xl sm:text-4xl">¿Tienes alguna duda?</h2>
            <p className="mt-4 max-w-md text-lg text-brand-gray">
              Pregúntanos por un producto, tu pedido o tu entrega. Te contesta una persona.
            </p>
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="mt-6 inline-block break-all font-display text-2xl text-brand-goldDark underline decoration-brand-goldDark/40 underline-offset-8 hover:decoration-brand-goldDark sm:text-3xl"
            >
              {CONTACT_EMAIL}
            </a>
            <div className="mt-8">
              <Link
                href="/contacto/"
                className="rounded-sm bg-brand-black px-6 py-3 font-medium text-brand-ivory transition-colors hover:bg-brand-goldDark"
              >
                Ir a contacto
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
