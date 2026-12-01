export const metadata = { title: "Pago cancelado | Prismal Mesh" };

export default function Cancelado() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-32">
      <h1 className="font-display text-4xl sm:text-5xl">No se completó el pago</h1>
      <p className="mt-6 text-lg leading-relaxed text-brand-ivory/70">
        Tu pago no se realizó. Tu carrito sigue como lo dejaste, así que puedes intentarlo de nuevo.
      </p>
      <a href="../" className="mt-10 inline-block rounded-sm bg-brand-gold px-6 py-3 font-medium text-brand-black hover:bg-brand-goldLight">
        Volver al carrito
      </a>
    </main>
  );
}
