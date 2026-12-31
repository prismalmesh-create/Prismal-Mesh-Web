import type { Metadata } from "next";
import Link from "next/link";
import ClearCart from "@/components/ClearCart";
import OrderFolio from "@/components/OrderFolio";

export const metadata: Metadata = {
  title: "Pago pendiente | Prismal Mesh",
  robots: { index: false, follow: false },
};

export default function Pendiente() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-32">
      <ClearCart />
      <h1 className="font-display text-4xl sm:text-5xl">Tu pago está pendiente</h1>
      <OrderFolio />
      <p className="mt-6 text-lg leading-relaxed text-brand-ivory/70">
        Registramos tu pedido. Si elegiste pagar en efectivo, completa el pago con el comprobante
        que te dio Mercado Pago. Cuando se acredite, te avisaremos por WhatsApp en cuanto esté
        listo para recoger.
      </p>
      <div className="mt-10 flex flex-wrap gap-3">
        <Link href="/pedidos/" className="inline-flex h-12 items-center rounded-full bg-brand-gold px-6 font-semibold text-brand-black hover:bg-brand-goldLight">
          Ver estado de mi pedido
        </Link>
        <Link href="/" className="inline-flex h-12 items-center rounded-full border border-brand-gold/45 px-6 font-medium text-brand-ivory hover:border-brand-goldLight">
          Volver a la tienda
        </Link>
      </div>
    </main>
  );
}
