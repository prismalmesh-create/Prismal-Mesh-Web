import type { Metadata } from "next";
import Link from "next/link";
import ClearCart from "@/components/ClearCart";
import OrderFolio from "@/components/OrderFolio";

export const metadata: Metadata = {
  title: "Gracias por tu compra | Prismal Mesh",
  robots: { index: false, follow: false },
};

export default function Gracias() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-32">
      <ClearCart />
      <h1 className="font-display text-4xl sm:text-5xl">Gracias por tu compra</h1>
      <OrderFolio />
      <p className="mt-6 text-lg leading-relaxed text-brand-ivory/70">
        Recibimos tu pago. Mercado Pago te enviará tu comprobante de pago por correo y nosotros
        te avisaremos por WhatsApp cuando tu pedido esté listo en el punto de recogida que elegiste.
      </p>
      <Link href="/" className="mt-10 inline-block rounded-sm bg-brand-gold px-6 py-3 font-medium text-brand-black hover:bg-brand-goldLight">
        Volver a la tienda
      </Link>
    </main>
  );
}
