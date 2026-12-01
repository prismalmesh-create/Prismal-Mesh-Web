import Logo from "@/components/Logo";
import PrismMesh from "@/components/PrismMesh";

// Cambia este correo por el real antes de publicar.
const CONTACT_EMAIL = "hola@prismalmesh.com";

const services = [
  {
    name: "Diseño de marca y web",
    text: "Identidad, tipografía y una página que se ve como tu empresa y no como una plantilla.",
  },
  {
    name: "Desarrollo a medida",
    text: "Sitios rápidos con Next.js y Tailwind, listos para crecer cuando tu producto crezca.",
  },
  {
    name: "Lanzamiento y mantenimiento",
    text: "Publicamos tu sitio, medimos cómo funciona y lo mantenemos al día.",
  },
];

const steps = [
  { title: "Conversamos", text: "Entendemos tu negocio, tu público y lo que necesitas lograr." },
  { title: "Diseñamos", text: "Te mostramos pantallas reales para que opines antes de programar." },
  { title: "Construimos", text: "Desarrollamos el sitio por partes y te lo enseñamos en cada avance." },
  { title: "Publicamos", text: "Lo ponemos en línea y te dejamos todo documentado." },
];

export default function Home() {
  return (
    <main>
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <a href="#inicio" className="flex items-center gap-3">
          <Logo />
          <span className="font-display text-lg tracking-wide">Prismal Mesh</span>
        </a>
        <nav className="flex gap-6 text-sm text-brand-ivory/70">
          <a href="#servicios" className="hover:text-brand-goldLight">Servicios</a>
          <a href="#proceso" className="hover:text-brand-goldLight">Proceso</a>
          <a href="#contacto" className="hover:text-brand-goldLight">Contacto</a>
        </nav>
      </header>

      <section
        id="inicio"
        className="mx-auto grid max-w-6xl items-center gap-10 px-6 pb-24 pt-10 lg:grid-cols-[1.05fr_1fr] lg:pt-16"
      >
        <div>
          <h1 className="font-display text-5xl leading-[1.05] sm:text-6xl lg:text-7xl">
            Diseñamos la malla que une tu producto.
          </h1>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-brand-ivory/70">
            Prismal Mesh crea sitios y productos web a medida. Diseño, código y
            lanzamiento en un solo equipo.
          </p>
          <div className="mt-10 flex flex-wrap gap-4">
            <a
              href="#contacto"
              className="rounded-sm bg-brand-gold px-6 py-3 font-medium text-brand-black transition-colors hover:bg-brand-goldLight"
            >
              Escríbenos
            </a>
            <a
              href="#servicios"
              className="rounded-sm border border-brand-gold/50 px-6 py-3 text-brand-ivory transition-colors hover:border-brand-goldLight hover:text-brand-goldLight"
            >
              Ver servicios
            </a>
          </div>
        </div>
        <PrismMesh className="w-full" />
      </section>

      <section id="servicios" className="border-t border-brand-gold/20">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-24 lg:grid-cols-[1fr_2fr]">
          <h2 className="font-display text-3xl sm:text-4xl">Lo que hacemos</h2>
          <dl className="divide-y divide-brand-gold/20">
            {services.map((s) => (
              <div key={s.name} className="grid gap-2 py-6 first:pt-0 sm:grid-cols-[1fr_1.4fr] sm:gap-8">
                <dt className="font-display text-xl text-brand-goldLight">{s.name}</dt>
                <dd className="max-w-md leading-relaxed text-brand-ivory/70">{s.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section id="proceso" className="bg-brand-ivory text-brand-black">
        <div className="mx-auto max-w-6xl px-6 py-24">
          <h2 className="font-display text-3xl sm:text-4xl">Cómo trabajamos</h2>
          <ol className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <li key={s.title} className="border-t-2 border-brand-goldDark pt-4">
                <span className="font-display text-2xl text-brand-goldDark">{i + 1}</span>
                <h3 className="mt-2 font-display text-xl">{s.title}</h3>
                <p className="mt-2 leading-relaxed text-brand-gray">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="contacto">
        <div className="mx-auto max-w-6xl px-6 py-28">
          <h2 className="font-display text-4xl sm:text-5xl">¿Tienes un proyecto en mente?</h2>
          <p className="mt-4 max-w-md text-lg text-brand-ivory/70">
            Cuéntanos qué quieres construir y te respondemos en un día hábil.
          </p>
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="mt-8 inline-block break-all font-display text-2xl text-brand-goldLight underline decoration-brand-gold/40 underline-offset-8 hover:decoration-brand-goldLight sm:text-3xl"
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
