import { CONTACT_EMAIL } from "@/lib/site";

export const metadata = {
  title: "Contacto | Prismal Mesh",
  description: "Escríbenos para resolver dudas sobre productos o pedidos.",
};

export default function Contacto() {
  return (
    <section className="bg-brand-ivory text-brand-black">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-24">
        <h1 className="font-display text-4xl sm:text-5xl">Contacto</h1>
        <p className="mt-4 max-w-md text-lg text-brand-gray">
          Escríbenos si tienes una duda sobre un producto o un pedido, o para saber de nuevos lanzamientos.
        </p>
        <a
          href={`mailto:${CONTACT_EMAIL}`}
          className="mt-8 inline-block break-all font-display text-2xl text-brand-goldDark underline decoration-brand-goldDark/40 underline-offset-8 hover:decoration-brand-goldDark sm:text-3xl"
        >
          {CONTACT_EMAIL}
        </a>
      </div>
    </section>
  );
}
