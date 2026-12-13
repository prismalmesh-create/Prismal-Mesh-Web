// Correo oficial de la tienda.
export const CONTACT_EMAIL = "prismalmesh@gmail.com";

export const NAV = [
  { href: "/", label: "Inicio" },
  { href: "/tienda/", label: "Tienda" },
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
    a: "Con Mercado Pago: tarjeta de débito o crédito, transferencia o efectivo en tiendas de conveniencia. No necesitas tener cuenta de Mercado Pago para pagar con tarjeta.",
  },
  {
    q: "¿Es seguro comprar aquí?",
    a: "Sí. El pago se hace en la página de Mercado Pago; nosotros nunca vemos ni guardamos los datos de tu tarjeta.",
  },
  {
    q: "¿A dónde entregan y cuánto cuesta el envío?",
    a: "Entregamos en Tepeaca, Tecamachalco y Acatzingo, Puebla. El envío es gratis en compras desde $199; en compras menores cuesta $80.",
  },
  {
    q: "¿Puedo recoger mi pedido sin pagar envío?",
    a: "Sí. Al pagar elige “Recoger en mostrador” y no pagas envío. Estamos en San Nicolás Zoyapetlayoca, Tepeaca; te mandamos la ubicación exacta por WhatsApp cuando tu pedido esté listo.",
  },
  {
    q: "¿Cómo sé que recibieron mi pedido?",
    a: "Al terminar el pago te llega la confirmación al correo que escribiste. Con tu teléfono te avisamos cuando vayamos en camino.",
  },
  {
    q: "Soy menor de edad, ¿puedo comprar?",
    a: "Puedes armar tu carrito, pero pide a tu mamá, papá o un adulto de confianza que haga el pago y reciba el pedido contigo.",
  },
  {
    q: "Tengo una duda sobre un producto o mi pedido",
    a: "Escríbenos a prismalmesh@gmail.com y te contesta una persona.",
  },
];

// Mostrador para recoger pedidos (gratis). Se muestra en el carrito, Contacto y producto.
// Por privacidad solo se publica la zona; la dirección exacta se manda al cliente por WhatsApp.
export const PICKUP = {
  zona: "San Nicolás Zoyapetlayoca, Tepeaca",
  horario: [
    { dias: "Lunes, jueves y viernes", horas: "4:00 a 8:00 pm" },
    { dias: "Miércoles", horas: "5:00 a 8:00 pm" },
    // Sábado y domingo: pendiente de confirmar con Manuel.
  ],
  nota: "Martes cerrado.",
};

// Datos del responsable para el aviso de privacidad (/privacidad).
// La ley pide la identidad y el domicilio de quien es responsable de los datos:
// si vendes como persona física, pon tu nombre completo, p. ej. "Manuel … (Prismal Mesh)".
export const PRIVACY = {
  responsable: "José Manuel Robles González, con nombre comercial Prismal Mesh",
  domicilio: "San Nicolás Zoyapetlayoca, Tepeaca, Puebla, C.P. 75215",
  actualizado: "13 de diciembre de 2026",
};
