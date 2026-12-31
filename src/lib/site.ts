import { LUGARES_TEXTO, hayCostoRecogida } from "./puntos";
import { FREE_SHIPPING_FROM, SHIPPING_FEE } from "./products";
// Correo oficial de la tienda.
export const CONTACT_EMAIL = "prismalmesh@gmail.com";

// Número de WhatsApp de atención a clientes (10 dígitos en México, ej. "2221234567").
// Si se deja vacío, los botones de consulta abren correo electrónico automáticamente.
export const WHATSAPP_PHONE = "";

export const ESTIMATED_PICKUP_TEXT =
  "En San Nicolás (negocio principal): entrega el mismo día en horario de atención. En puntos de recogida asociados: listo en 2 a 3 días hábiles.";

export const WARRANTY_TEXT =
  "Compra protegida: si llega dañado o distinto a lo publicado, lo cambiamos o devolvemos en tu punto dentro de los primeros 7 días.";

export function supportHref(message: string, subject = "Consulta Prismal Mesh"): { href: string; isWhatsApp: boolean } {
  const digits = WHATSAPP_PHONE.replace(/\D/g, "");
  if (/^\d{10}$/.test(digits)) {
    return { href: `https://wa.me/52${digits}?text=${encodeURIComponent(message)}`, isWhatsApp: true };
  }
  return {
    href: `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`,
    isWhatsApp: false,
  };
}

export const NAV = [
  { href: "/", label: "Inicio" },
  { href: "/tienda/", label: "Tienda" },
  { href: "/pedidos/", label: "Mis compras" },
  { href: "/nosotros/", label: "Nosotros" },
  { href: "/contacto/", label: "Contacto" },
];

export const categories = [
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

export const reasons = [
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

// Preguntas frecuentes (página de Contacto y resumen en Inicio).
// Revisa que las respuestas coincidan con cómo trabajas; cámbialas aquí y se actualizan en todo el sitio.
export const faqs = [
  {
    q: "¿Cómo puedo pagar?",
    a: "Con tarjeta de débito o crédito a través de Mercado Pago. No necesitas tener cuenta de Mercado Pago para pagar con tu tarjeta.",
  },
  {
    q: "¿Es seguro comprar aquí?",
    a: "Sí. El pago se hace en la página de Mercado Pago; nosotros nunca vemos ni guardamos los datos de tu tarjeta.",
  },
  {
    q: "¿Hacen entregas a domicilio?",
    a: `Por ahora no: compras en línea y recoges tu pedido en uno de nuestros puntos de recolección (${LUGARES_TEXTO}). ${
      hayCostoRecogida
        ? `En San Nicolás siempre es gratis; en los demás puntos es gratis en compras desde $${FREE_SHIPPING_FROM} y, si no, cuesta $${SHIPPING_FEE}.`
        : "Recoger no tiene costo."
    } Al pagar eliges tu punto y te avisamos por WhatsApp cuando esté listo.`,
  },
  {
    q: "¿Cómo sé cómo va mi pedido?",
    a: "Al terminar el pago te llega el comprobante de Mercado Pago al correo que escribiste, y en la sección «Mis compras» puedes ver en vivo el estado de pago y entrega con tu folio y teléfono. Además te avisamos por WhatsApp cuando esté listo para recoger.",
  },
  {
    q: "Soy menor de edad, ¿puedo comprar?",
    a: "Puedes armar tu carrito, pero pide a tu mamá, papá o un adulto de confianza que haga el pago y recoja el pedido contigo.",
  },
  {
    q: "¿Qué pasa si mi producto llega dañado o equivocado?",
    a: "Tienes 7 días naturales desde la entrega para reportarlo con tu folio y foto. Lo cambiamos sin costo o te reembolsamos a tu tarjeta (productos de skincare, belleza y suplementos deben conservar su sello cerrado salvo daño de origen). Consulta todos los detalles en Cambios y devoluciones.",
  },
  {
    q: "Tengo una duda sobre un producto o mi pedido",
    a: "Escríbenos a prismalmesh@gmail.com y te contesta una persona.",
  },
];

// Datos del responsable para el aviso de privacidad (/privacidad).
// La ley pide la identidad y el domicilio de quien es responsable de los datos:
// si vendes como persona física, pon tu nombre completo, p. ej. "Manuel … (Prismal Mesh)".
export const PRIVACY = {
  responsable: "José Manuel Robles González, con nombre comercial Prismal Mesh",
  domicilio: "San Nicolás Zoyapetlayoca, Tepeaca, Puebla, C.P. 75215",
  actualizado: "13 de diciembre de 2026",
};
