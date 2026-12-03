// Cambia este correo por el real antes de publicar.
export const CONTACT_EMAIL = "hola@prismalmesh.com";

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
