import ClearCart from "@/components/ClearCart";

export const metadata = { title: "Gracias por tu compra | Prismal Mesh" };

export default function Gracias() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-32">
      <ClearCart />
      <h1 className="font-display text-4xl sm:text-5xl">Gracias por tu compra</h1>
      <p className="mt-6 text-lg leading-relaxed text-brand-ivory/70">
        Recibimos tu pago. Te llegará la confirmación por correo y te avisaremos
        por WhatsApp cuando tu pedido esté listo en el punto de recogida que elegiste.
      </p>
      <a href="../" className="mt-10 inline-block rounded-sm bg-brand-gold px-6 py-3 font-medium text-brand-black hover:bg-brand-goldLight">
        Volver a la tienda
      </a>
    </main>
  );
}
