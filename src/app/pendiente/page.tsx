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
        Registramos tu pedido. Si elegiste pagar en efectivo o por SPEI, completa el pago con la
        referencia que te dio Openpay. Cuando se acredite, te avisaremos por WhatsApp en cuanto esté
        listo para recoger.
      </p>
      <Link href="/" className="mt-10 inline-block rounded-sm bg-brand-gold px-6 py-3 font-medium text-brand-black hover:bg-brand-goldLight">
        Volver a la tienda
      </Link>
    </main>
  );
}
