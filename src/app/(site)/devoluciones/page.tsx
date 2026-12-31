import Link from "next/link";
import { CONTACT_EMAIL, PRIVACY, supportHref } from "@/lib/site";

export const metadata = {
  title: "Cambios, devoluciones y cancelaciones | Prismal Mesh",
  description:
    "Política de cambios, devoluciones, garantía y cancelaciones de Prismal Mesh para compras en línea y app.",
};

const h2 = "mt-10 font-display text-2xl text-brand-goldLight";
const p = "mt-3 leading-relaxed text-brand-ivory/85";
const ul = "mt-3 list-disc space-y-1.5 pl-6 leading-relaxed text-brand-ivory/85";

export default function Devoluciones() {
  const help = supportHref(
    "Hola, necesito ayuda con un cambio, devolución o cancelación de mi pedido.",
    "Solicitud de cambio o devolución — Prismal Mesh",
  );

  return (
    <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-16">
      <h1 className="font-display text-4xl sm:text-5xl">Cambios, devoluciones y cancelaciones</h1>
      <p className="mt-3 text-sm text-brand-ivory/65">Última actualización: 31 de diciembre de 2026</p>

      <p className={p}>
        En <strong>Prismal Mesh</strong> ({PRIVACY.responsable}, con domicilio en {PRIVACY.domicilio}) queremos que
        compres con tranquilidad. Esta política aplica a todas las compras realizadas en{" "}
        <strong>prismalmesh.com</strong> y en la app de Prismal Mesh para Android.
      </p>

      <h2 className={h2}>1. Plazo para reportar un problema</h2>
      <p className={p}>
        Tienes hasta <strong>7 días naturales</strong> a partir de la fecha en que recoges tu pedido para reportar un
        producto dañado, equivocado, incompleto o con defecto de fabricación. Te recomendamos revisar visualmente tu
        paquete al momento de recibirlo en el punto de recolección.
      </p>

      <h2 className={h2}>2. Cuándo sí procede cambio o reembolso</h2>
      <ul className={ul}>
        <li>
          <strong>Producto equivocado:</strong> recibiste un artículo o presentación distinta a la que pagaste.
        </li>
        <li>
          <strong>Producto dañado o incompleto:</strong> llegó roto, derramado, golpeado o faltó alguna pieza del
          pedido.
        </li>
        <li>
          <strong>Defecto de fábrica:</strong> fallas de funcionamiento en accesorios o artículos electrónicos dentro de
          los primeros 7 días naturales de uso normal.
        </li>
      </ul>

      <h2 className={h2}>3. Casos en los que no aplica devolución</h2>
      <ul className={ul}>
        <li>
          <strong>Cuidado personal, belleza, skincare y suplementos abiertos:</strong> por razones de higiene y salud,
          estos productos no aceptan devolución ni cambio por arrepentimiento una vez abierto o roto el sello de
          seguridad, salvo que hayan llegado dañados, derramados o equivocados de origen.
        </li>
        <li>
          <strong>Daño por mal uso:</strong> productos golpeados, mojados, manipulados indebidamente o devueltos sin su
          empaque y accesorios completos.
        </li>
        <li>
          <strong>Solicitudes fuera de plazo:</strong> reportes hechos después de los 7 días naturales posteriores a la
          entrega.
        </li>
      </ul>

      <h2 className={h2}>4. Cómo solicitar un cambio o devolución</h2>
      <ol className="mt-3 list-decimal space-y-2 pl-6 leading-relaxed text-brand-ivory/85">
        <li>
          Escríbenos a{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-brand-goldLight underline underline-offset-4">
            {CONTACT_EMAIL}
          </a>{" "}
          (o desde el botón de contacto de tu pedido en{" "}
          <Link href="/pedidos/" className="text-brand-goldLight underline underline-offset-4">
            Mis compras
          </Link>
          ) indicando tu <strong>número de folio</strong>.
        </li>
        <li>
          Adjunta <strong>fotografías claras</strong> del producto, su empaque y el daño o error (en fallas de
          accesorios electrónicos, un video corto de 5 segundos agiliza la revisión).
        </li>
        <li>
          Te confirmaremos en menos de <strong>24 horas hábiles</strong> y te indicaremos cómo entregar el artículo en
          tu mismo punto de recolección, <strong>sin costo adicional</strong> para ti.
        </li>
      </ol>

      <h2 className={h2}>5. Opciones de solución y tiempos de reembolso</h2>
      <p className={p}>Una vez validada la solicitud y recibido el producto (cuando aplique), puedes elegir entre:</p>
      <ul className={ul}>
        <li>
          <strong>Cambio físico sin costo</strong> por una pieza nueva en el mismo punto de recolección (sujeto a
          existencia).
        </li>
        <li>
          <strong>Cupón de saldo a favor</strong> por el 100% del monto del producto para usar en la tienda.
        </li>
        <li>
          <strong>Reembolso a tu tarjeta:</strong> se procesa directamente a la misma tarjeta con la que pagaste en un
          plazo de <strong>1 a 3 días hábiles</strong>. El tiempo en que se refleja en tu estado de cuenta depende de
          tu banco (habitualmente de 3 a 10 días hábiles).
        </li>
      </ul>

      <h2 className={h2}>6. Cancelaciones y pedidos no recogidos</h2>
      <ul className={ul}>
        <li>
          <strong>Antes de la entrega:</strong> puedes solicitar la cancelación escribiéndonos con tu folio. Si el
          pedido aún no se ha entregado al cliente, procesamos la cancelación y el reembolso a tu tarjeta.
        </li>
        <li>
          <strong>Tiempo de resguardo en punto de recolección:</strong> tu pedido permanece disponible durante{" "}
          <strong>7 días naturales</strong> desde que te avisamos que está listo. Si no se recoge en ese plazo, regresa
          a nuestro mostrador principal en San Nicolás Zoyapetlayoca para coordinar una nueva recolección o reembolso.
        </li>
      </ul>

      <div className="mt-10 flex flex-wrap gap-3">
        <a
          href={help.href}
          target={help.isWhatsApp ? "_blank" : undefined}
          rel={help.isWhatsApp ? "noopener noreferrer" : undefined}
          className="inline-flex h-12 items-center rounded-full bg-brand-gold px-6 font-semibold text-brand-black hover:bg-brand-goldLight"
        >
          {help.isWhatsApp ? "Contactar por WhatsApp" : "Solicitar ayuda por correo"}
        </a>
        <Link
          href="/pedidos/"
          className="inline-flex h-12 items-center rounded-full border border-brand-gold/45 px-6 font-medium text-brand-ivory hover:border-brand-goldLight"
        >
          Ir a Mis compras
        </Link>
      </div>
    </article>
  );
}
