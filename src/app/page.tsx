import Logo from "@/components/Logo";
import PrismMesh from "@/components/PrismMesh";
import ProductGrid from "@/components/ProductGrid";
import { CartButton } from "@/components/CartUI";

// Cambia este correo por el real antes de publicar.
const CONTACT_EMAIL = "hola@prismalmesh.com";

const categories = [
  {
    id: "tecnologia",
    name: "Tecnología",
    text: "Lo que usas todos los días, sin complicaciones.",
    items: ["Audífonos y bocinas", "Cargadores y cables", "Accesorios para celular", "Gadgets para el hogar"],
    style: "border border-brand-gold/40 text-brand-ivory",
    sub: "text-brand-ivory/70",
    rule: "border-brand-gold/30",
  },
  {
    id: "belleza",
    name: "Belleza",
    text: "Cuidado personal para tu rutina de cada día.",
    items: ["Cuidado de la piel", "Maquillaje", "Cuidado del cabello", "Fragancias"],
    style: "bg-brand-gold text-brand-black",
    sub: "text-brand-black/75",
    rule: "border-brand-black/25",
  },
  {
    id: "estilo-de-vida",
    name: "Estilo de vida",
    text: "Detalles que hacen tu casa y tu día más agradables.",
    items: ["Hogar y decoración", "Bienestar", "Accesorios", "Regalos"],
    style: "bg-brand-ivory text-brand-black",
    sub: "text-brand-gray",
    rule: "border-brand-black/20",
  },
];

const reasons = [
  {
    title: "Selección cuidada",
    text: "Elegimos cada producto uno por uno, para que no tengas que buscar entre cientos de opciones.",
  },
  {
    title: "Información clara",
    text: "Fotos, medidas y descripciones sencillas para que sepas qué recibes antes de comprar.",
  },
  {
    title: "Atención directa",
    text: "Si tienes una duda sobre un producto o un pedido, te contesta una persona.",
  },
];

export default function Home() {
  return (
    <main>
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <a href="#inicio" className="flex items-center gap-3">
          <Logo />
          <span className="font-display text-lg tracking-wide">Prismal Mesh</span>
        </a>
        <nav className="flex items-center gap-6 text-sm text-brand-ivory/70">
          <a href="#tienda" className="hover:text-brand-goldLight">Tienda</a>
          <a href="#categorias" className="hover:text-brand-goldLight">Categorías</a>
          <a href="#por-que" className="hover:text-brand-goldLight">Por qué Prismal</a>
          <a href="#contacto" className="hover:text-brand-goldLight">Contacto</a>
          <CartButton />
        </nav>
      </header>

      <section
        id="inicio"
        className="mx-auto grid max-w-6xl items-center gap-10 px-6 pb-24 pt-10 lg:grid-cols-[1.05fr_1fr] lg:pt-16"
      >
        <div>
          <h1 className="font-display text-5xl leading-[1.05] sm:text-6xl lg:text-7xl">
            Tecnología, belleza y estilo de vida en un solo lugar.
          </h1>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-brand-ivory/70">
            Prismal Mesh es una tienda en línea con productos seleccionados
            para tu día a día. Estamos preparando el lanzamiento.
          </p>
          <div className="mt-10 flex flex-wrap gap-4">
            <a
              href="#tienda"
              className="rounded-sm bg-brand-gold px-6 py-3 font-medium text-brand-black transition-colors hover:bg-brand-goldLight"
            >
              Ver productos
            </a>
            <a
              href={`mailto:${CONTACT_EMAIL}?subject=Quiero%20saber%20cu%C3%A1ndo%20abre%20la%20tienda`}
              className="rounded-sm border border-brand-gold/50 px-6 py-3 text-brand-ivory transition-colors hover:border-brand-goldLight hover:text-brand-goldLight"
            >
              Avisarme del lanzamiento
            </a>
          </div>
        </div>
        <PrismMesh className="w-full" />
      </section>

      <section id="tienda" className="border-t border-brand-gold/20">
        <div className="mx-auto max-w-6xl px-6 py-24">
          <h2 className="font-display text-3xl sm:text-4xl">Productos</h2>
          <ProductGrid />
        </div>
      </section>

      <section id="categorias" className="border-t border-brand-gold/20">
        <div className="mx-auto max-w-6xl px-6 py-24">
          <h2 className="font-display text-3xl sm:text-4xl">Tres categorías, una sola tienda</h2>
          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {categories.map((c) => (
              <article key={c.id} id={c.id} className={`flex flex-col rounded-sm p-8 ${c.style}`}>
                <h3 className="font-display text-3xl">{c.name}</h3>
                <p className={`mt-3 leading-relaxed ${c.sub}`}>{c.text}</p>
                <ul className={`mt-8 divide-y ${c.rule} border-t ${c.rule}`}>
                  {c.items.map((item) => (
                    <li key={item} className="py-3">{item}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="por-que" className="border-t border-brand-gold/20">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-24 lg:grid-cols-[1fr_2fr]">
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

      <section id="contacto" className="bg-brand-ivory text-brand-black">
        <div className="mx-auto max-w-6xl px-6 py-28">
          <h2 className="font-display text-4xl sm:text-5xl">Entérate cuando abramos</h2>
          <p className="mt-4 max-w-md text-lg text-brand-gray">
            Escríbenos y te avisamos del lanzamiento. También puedes
            preguntarnos por algún producto que te interese.
          </p>
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="mt-8 inline-block break-all font-display text-2xl text-brand-goldDark underline decoration-brand-goldDark/40 underline-offset-8 hover:decoration-brand-goldDark sm:text-3xl"
          >
            {CONTACT_EMAIL}
          </a>
        </div>
      </section>

      <footer className="border-t border-brand-gold/20">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-8 text-sm text-brand-ivory/50">
          <span>© {new Date().getFullYear()} Prismal Mesh</span>
          <Logo className="h-5 w-5 opacity-70" />
        </div>
      </footer>
    </main>
  );
}
