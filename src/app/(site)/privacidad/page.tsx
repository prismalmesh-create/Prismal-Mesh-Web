import Link from "next/link";
import { CONTACT_EMAIL, PRIVACY } from "@/lib/site";

export const metadata = {
  title: "Aviso de privacidad | Prismal Mesh",
  description: "Cómo Prismal Mesh usa y protege tus datos personales en la tienda en línea y en la app.",
};

// Aviso de privacidad integral (Ley Federal de Protección de Datos Personales en Posesión de los
// Particulares, DOF 20-03-2025). Los datos del responsable se editan en PRIVACY (src/lib/site.ts).
// También es la "política de privacidad" que pide Google Play para la app.

const h2 = "mt-10 font-display text-2xl text-brand-goldLight";
const p = "mt-3 leading-relaxed text-brand-ivory/85";
const ul = "mt-3 list-disc space-y-1.5 pl-6 leading-relaxed text-brand-ivory/85";

export default function Privacidad() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-16">
      <h1 className="font-display text-4xl sm:text-5xl">Aviso de privacidad</h1>
      <p className="mt-3 text-sm text-brand-ivory/65">Última actualización: {PRIVACY.actualizado}</p>

      <h2 className={h2}>1. Quién es responsable de tus datos</h2>
      <p className={p}>
        {PRIVACY.responsable} (en adelante, “Prismal Mesh”), con domicilio en {PRIVACY.domicilio}, es responsable del
        tratamiento de los datos personales que nos proporcionas en la tienda en línea prismalmesh.com y en la app de
        Prismal Mesh para Android. Para cualquier tema de privacidad escríbenos a{" "}
        <a href={`mailto:${CONTACT_EMAIL}`} className="text-brand-goldLight underline underline-offset-4">
          {CONTACT_EMAIL}
        </a>
        .
      </p>

      <h2 className={h2}>2. Qué datos recabamos</h2>
      <ul className={ul}>
        <li>
          <strong>Para tu pedido:</strong> nombre completo, correo electrónico, teléfono y el punto de recogida que
          elijas.
        </li>
        <li>
          <strong>Del pedido:</strong> productos, cantidades, importes, punto de recogida, estado del pago y de la
          entrega.
        </li>
        <li>
          <strong>Si administras la tienda:</strong> correo y contraseña de acceso al panel (la contraseña se guarda
          cifrada).
        </li>
      </ul>
      <p className={p}>
        <strong>No recabamos datos de tu tarjeta ni de tu cuenta bancaria.</strong> El pago se hace directamente en
        Mercado Pago; nosotros solo recibimos el resultado (aprobado, pendiente o rechazado) y el número de operación.
        Tampoco pedimos datos personales sensibles.
      </p>

      <h2 className={h2}>3. Para qué usamos tus datos</h2>
      <p className={p}>Finalidades necesarias para darte el servicio:</p>
      <ul className={ul}>
        <li>Registrar tu pedido y procesar el pago con Mercado Pago.</li>
        <li>Preparar tu pedido y tenerlo listo en el punto de recogida que elegiste.</li>
        <li>Avisarte del estado de tu pedido por correo, llamada o WhatsApp.</li>
        <li>Atender dudas, aclaraciones, cambios y devoluciones.</li>
        <li>Cumplir obligaciones legales y fiscales.</li>
      </ul>
      <p className={p}>
        <strong>No usamos tus datos para publicidad ni los vendemos.</strong> Si en el futuro quisiéramos mandarte
        promociones, te pediremos tu consentimiento antes y podrás negarte sin que eso afecte tus compras.
      </p>

      <h2 className={h2}>4. Con quién compartimos tus datos</h2>
      <p className={p}>Solo con quien hace falta para cumplir tu pedido:</p>
      <ul className={ul}>
        <li>
          <strong>Mercado Pago</strong>, para procesar tu pago (con tu nombre, correo, teléfono e importe).
        </li>
        <li>
          <strong>Los negocios asociados que funcionan como punto de recogida</strong>, únicamente con tu nombre y folio
          de pedido (sin tu teléfono, sin precios y sin detalle de productos), y para entregártelo validan el código QR
          o PIN de 4 dígitos que solo tú conoces.
        </li>
        <li>
          <strong>Proveedores de tecnología</strong> que alojan la tienda y su base de datos (Cloudflare y Supabase).
          Guardan la información por cuenta nuestra y pueden tener servidores fuera de México.
        </li>
        <li>Autoridades, solo cuando la ley nos lo exija.</li>
      </ul>

      <h2 className={h2}>5. Cuánto tiempo guardamos tus datos</h2>
      <p className={p}>
        Mientras sean necesarios para tu pedido, para atender aclaraciones y durante el tiempo que nos obliguen las
        leyes fiscales y comerciales. Después los eliminamos.
      </p>

      <h2 className={h2}>6. Tus derechos (ARCO) y cómo retirar tu consentimiento</h2>
      <p className={p}>
        Puedes <strong>acceder</strong> a tus datos, pedir que los <strong>rectifiquemos</strong> si están mal, que los{" "}
        <strong>cancelemos</strong> o <strong>oponerte</strong> a su uso, así como revocar tu consentimiento o limitar
        su uso. Para hacerlo, escribe a{" "}
        <a href={`mailto:${CONTACT_EMAIL}`} className="text-brand-goldLight underline underline-offset-4">
          {CONTACT_EMAIL}
        </a>{" "}
        con:
      </p>
      <ul className={ul}>
        <li>Tu nombre y un medio para responderte.</li>
        <li>Una identificación (o la de tu representante legal y el documento que lo acredite).</li>
        <li>Qué derecho quieres ejercer y sobre qué datos, y cualquier dato que nos ayude a ubicarlos (por ejemplo, tu número de pedido).</li>
      </ul>
      <p className={p}>
        Te responderemos por el mismo medio dentro de los plazos que marca la ley. Algunos datos los tendremos que
        conservar si una obligación legal nos lo pide (por ejemplo, la información fiscal de una venta).
      </p>

      <h2 className={h2}>7. Menores de edad</h2>
      <p className={p}>
        Nuestros productos se dirigen a todo público, pero las compras deben hacerlas personas mayores de edad. Si eres
        menor, pide a tu mamá, papá o tutor que haga el pago y nos dé sus datos.
      </p>

      <h2 className={h2}>8. Cookies y almacenamiento local del navegador</h2>
      <p className={p}>
        La tienda guarda únicamente en tu propio navegador o teléfono tu carrito, productos favoritos, vistos
        recientemente, tus folios de compra para consultarlos rápido y —solo si tú dejas marcada la casilla— tus datos
        de contacto para futuras compras (puedes borrarlos cuando quieras desde el carrito). No usamos cookies de
        publicidad ni herramientas de rastreo. La app de Android no pide permisos de ubicación, cámara, contactos ni
        archivos; solo usa internet.
      </p>

      <h2 className={h2}>9. Cambios a este aviso</h2>
      <p className={p}>
        Si cambiamos este aviso, publicaremos la nueva versión en esta misma página con su fecha de actualización.
      </p>

      <h2 className={h2}>10. Autoridad</h2>
      <p className={p}>
        Si consideras que tu derecho a la protección de datos fue vulnerado, puedes acudir a la Secretaría
        Anticorrupción y Buen Gobierno, autoridad en la materia.
      </p>

      <p className="mt-12">
        <Link href="/contacto/" className="text-brand-goldLight underline underline-offset-4">
          ¿Dudas? Escríbenos
        </Link>
      </p>
    </article>
  );
}
