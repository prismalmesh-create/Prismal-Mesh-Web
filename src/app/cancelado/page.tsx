import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Pago cancelado | Prismal Mesh",
  robots: { index: false, follow: false },
};

export default function Cancelado() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-32">
      <h1 className="font-display text-4xl sm:text-5xl">No se completó el pago</h1>
      <p className="mt-6 text-lg leading-relaxed text-brand-ivory/70">
        Tu pago no se realizó. Tu carrito sigue como lo dejaste, así que puedes intentarlo de nuevo.
      </p>
      <Link href="/?carrito=1" className="mt-10 inline-block rounded-sm bg-brand-gold px-6 py-3 font-medium text-brand-black hover:bg-brand-goldLight">
        Volver al carrito
      </Link>
    </main>
  );
}
