import Link from "next/link";
import { CONTACT_EMAIL, faqs } from "@/lib/site";
import { costoTexto, puntosActivos } from "@/lib/puntos";
import { IconMail, IconShield, IconStore } from "@/components/Icons";
import Faq from "@/components/Faq";

export const metadata = {
  title: "Contacto y preguntas frecuentes | Prismal Mesh",
  description: "Escríbenos para resolver dudas sobre productos o pedidos. Formas de pago y puntos de recogida.",
};

const cards: { Icon: typeof IconMail; title: string; text: string; href?: string; cta?: string }[] = [
  { Icon: IconMail, title: "Escríbenos", text: "Te contesta una persona, no un robot.", href: `mailto:${CONTACT_EMAIL}`, cta: CONTACT_EMAIL },
  ...puntosActivos.map((p) => ({
    Icon: IconStore,
    title: `Recoge en ${p.lugar}`,
    text: [
      p.negocio,
      p.direccion || "Ubicación exacta por WhatsApp al confirmar tu pedido",
      p.tiempo,
      ...p.horario.map((h) => `${h.dias}: ${h.horas}`),
      p.nota ?? "",
      costoTexto(p),
    ]
      .filter(Boolean)
      .join(". ") + ".",
  })),
  { Icon: IconShield, title: "Pago seguro", text: "Con Mercado Pago: tarjeta, transferencia o efectivo." },
];

export default function Contacto() {
  return (
    <>
      <section className="bg-brand-ivory text-brand-black">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-20">
          <h1 className="font-display text-4xl sm:text-5xl">Contacto</h1>
          <p className="mt-4 max-w-xl text-lg text-brand-gray">
            ¿Tienes una duda sobre un producto o un pedido? Escríbenos. También aquí abajo están las preguntas más comunes.
          </p>

          <ul className="mt-10 grid gap-4 sm:grid-cols-2">
            {cards.map(({ Icon, title, text, href, cta }) => (
              <li key={title} className="flex flex-col rounded-2xl border border-brand-black/10 bg-white p-6 shadow-sm">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-gold/20 text-brand-goldDark">
                  <Icon />
                </span>
                <h2 className="mt-4 font-display text-2xl">{title}</h2>
                <p className="mt-1 leading-relaxed text-brand-gray">{text}</p>
                {href && (
                  <a
                    href={href}
                    className="mt-5 inline-flex min-h-12 items-center justify-center break-all rounded-full bg-brand-black px-5 text-center font-medium text-brand-ivory transition-colors hover:bg-brand-goldDark"
                  >
                    {cta}
                  </a>
                )}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="preguntas" className="scroll-mt-28">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 sm:py-20 lg:grid-cols-[1fr_2fr]">
          <div>
            <h2 className="font-display text-3xl sm:text-4xl">Preguntas frecuentes</h2>
            <p className="mt-3 text-brand-ivory/80">Toca una pregunta para ver la respuesta.</p>
            <Link
              href="/tienda/"
              className="mt-6 inline-flex h-12 items-center rounded-full bg-brand-gold px-7 font-semibold text-brand-black hover:bg-brand-goldLight"
            >
              Ir a la tienda
            </Link>
          </div>
          <Faq items={faqs} />
        </div>
      </section>
    </>
  );
}
