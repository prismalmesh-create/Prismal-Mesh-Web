import Link from "next/link";
import ProductGrid from "@/components/ProductGrid";
import { LogoFull } from "@/components/Logo";
import { IconGift, IconShield, IconStore } from "@/components/Icons";
import { CONTACT_EMAIL, categories, faqs, reasons } from "@/lib/site";
import Faq from "@/components/Faq";
import { FREE_SHIPPING_FROM, SHIPPING_FEE } from "@/lib/products";
import { ESTADO } from "@/lib/zona";
import { LUGARES_TEXTO, hayCostoRecogida } from "@/lib/puntos";

const benefits = [
  { Icon: IconShield, title: "Pago seguro", text: "Tarjeta, transferencia o efectivo con Mercado Pago." },
  { Icon: IconStore, title: "Recoge cerca de ti", text: `Compra en línea y recoge en nuestros puntos de recolección (${LUGARES_TEXTO}, ${ESTADO}).` },
  hayCostoRecogida
    ? { Icon: IconGift, title: `Gratis desde $${FREE_SHIPPING_FROM}`, text: `En San Nicolás siempre es gratis; en los demás puntos, $${SHIPPING_FEE} en compras menores.` }
    : { Icon: IconGift, title: "Recoger es gratis", text: "Sin costo de envío: te avisamos por WhatsApp cuando tu pedido esté listo." },
];

const catEmoji: Record<string, string> = { tecnologia: "🎧", belleza: "💄", "estilo-de-vida": "🕯️" };

export default function Home() {
  return (
    <>
      {/* Portada: en celular es compacta para que los productos aparezcan pronto. */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-6 px-4 pb-10 pt-6 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:gap-8 lg:pb-28 lg:pt-20">
          <div className="order-2 lg:order-1">
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-brand-gold sm:text-sm">Tienda en línea · Puebla</p>
            <h1 className="mt-3 font-display text-[2.4rem] leading-[1.08] sm:mt-5 sm:text-6xl lg:text-7xl">
              Tecnología, belleza y estilo de vida en un solo lugar.
            </h1>
            <p className="mt-4 max-w-md text-lg leading-relaxed text-brand-ivory/80 sm:mt-6">
              Productos seleccionados para tu día a día, con información clara y atención de una persona real.
            </p>
            <div className="mt-7 grid grid-cols-2 gap-3 sm:mt-10 sm:flex sm:flex-wrap sm:gap-4">
              <Link
                href="/tienda/"
                className="flex h-14 items-center justify-center rounded-full bg-brand-gold px-8 text-lg font-semibold text-brand-black transition hover:bg-brand-goldLight active:scale-[0.98]"
              >
                Ver la tienda
              </Link>
              <Link
                href="/nosotros/"
                className="flex h-14 items-center justify-center rounded-full border border-brand-gold/50 px-8 text-lg text-brand-ivory transition-colors hover:border-brand-goldLight hover:text-brand-goldLight"
              >
                Conócenos
              </Link>
            </div>
          </div>

          <div className="relative order-1 mx-auto w-full max-w-[8.5rem] sm:max-w-[16rem] lg:order-2 lg:max-w-md">
            <div className="hero-glow absolute -inset-8 sm:-inset-16" aria-hidden="true" />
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

      {/* Categorías: accesos rápidos tipo botón */}
      <section aria-labelledby="cats" className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2 id="cats" className="sr-only">Categorías</h2>
        <div className="grid grid-cols-3 gap-3 sm:gap-6">
          {categories.map((c) => (
            <Link
              key={c.id}
              href={`/tienda/?categoria=${c.id}`}
              className={`group flex min-h-28 flex-col justify-between rounded-2xl p-3 transition-transform duration-300 hover:-translate-y-1 active:scale-[0.98] sm:min-h-0 sm:p-8 ${c.style}`}
            >
              <span className="text-2xl sm:text-3xl" aria-hidden="true">{catEmoji[c.id]}</span>
              <div>
                <h3 className="mt-2 font-display text-lg leading-tight sm:text-3xl">{c.name}</h3>
                <p className={`mt-3 hidden leading-relaxed sm:block ${c.sub}`}>{c.text}</p>
                <ul className={`mt-6 hidden divide-y sm:block ${c.rule} border-t ${c.rule}`}>
                  {c.items.map((item) => (
                    <li key={item} className="py-3">{item}</li>
                  ))}
                </ul>
                <span className="mt-1 block text-xs font-medium opacity-80 sm:mt-6 sm:text-sm group-hover:underline">Ver →</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Destacados */}
      <section>
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-20">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-brand-gold sm:text-sm">Selección</p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl">Productos destacados</h2>
            </div>
            <Link
              href="/tienda/"
              className="flex h-11 shrink-0 items-center rounded-full border border-brand-gold/40 px-4 text-sm font-medium text-brand-goldLight hover:border-brand-goldLight"
            >
              Ver todo
            </Link>
          </div>
          <ProductGrid limit={8} />
        </div>
      </section>

      {/* Beneficios */}
      <section className="border-y border-brand-gold/20 bg-brand-gold/[0.04]">
        <ul className="mx-auto grid max-w-6xl gap-5 px-4 py-8 sm:grid-cols-3 sm:gap-8 sm:px-6 sm:py-10">
          {benefits.map(({ Icon, title, text }) => (
            <li key={title} className="flex items-start gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-gold/15 text-brand-goldLight">
                <Icon />
              </span>
              <div>
                <p className="font-display text-xl text-brand-goldLight">{title}</p>
                <p className="mt-0.5 leading-relaxed text-brand-ivory/80">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Por qué */}
      <section>
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 sm:py-24 lg:grid-cols-[1fr_2fr]">
          <h2 className="font-display text-3xl sm:text-4xl">Por qué comprar en Prismal Mesh</h2>
          <dl className="divide-y divide-brand-gold/20">
            {reasons.map((r) => (
              <div key={r.title} className="grid gap-2 py-5 first:pt-0 sm:grid-cols-[1fr_1.4fr] sm:gap-8 sm:py-6">
                <dt className="font-display text-xl text-brand-goldLight">{r.title}</dt>
                <dd className="max-w-md leading-relaxed text-brand-ivory/80">{r.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Preguntas frecuentes (las primeras tres) */}
      <section className="border-t border-brand-gold/20">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1fr_2fr]">
          <div>
            <h2 className="font-display text-3xl sm:text-4xl">Preguntas frecuentes</h2>
            <Link
              href="/contacto/#preguntas"
              className="mt-5 inline-flex h-11 items-center rounded-full border border-brand-gold/40 px-5 text-sm font-medium text-brand-goldLight hover:border-brand-goldLight"
            >
              Ver todas las preguntas
            </Link>
          </div>
          <Faq items={faqs.slice(0, 3)} />
        </div>
      </section>

      {/* Cierre */}
      <section className="bg-brand-ivory text-brand-black">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-12 sm:px-6 sm:py-20 md:grid-cols-[auto_1fr] md:gap-16">
          <LogoFull tone="light" className="mx-auto h-32 w-auto md:mx-0 md:h-56" />
          <div>
            <h2 className="font-display text-3xl sm:text-4xl">¿Tienes alguna duda?</h2>
            <p className="mt-3 max-w-md text-lg text-brand-gray">
              Pregúntanos por un producto, tu pedido o tu entrega. Te contesta una persona.
            </p>
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="mt-5 inline-block break-all py-1 font-display text-2xl text-brand-goldDark underline decoration-brand-goldDark/40 underline-offset-8 hover:decoration-brand-goldDark sm:text-3xl"
            >
              {CONTACT_EMAIL}
            </a>
            <div className="mt-6">
              <Link
                href="/contacto/"
                className="inline-flex h-12 items-center rounded-full bg-brand-black px-7 font-medium text-brand-ivory transition-colors hover:bg-brand-goldDark"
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
