// CATÁLOGO DE EJEMPLO: reemplaza nombres, descripciones y precios por los reales.
// Los precios están en pesos mexicanos (MXN).
// IMPORTANTE: el servidor tiene su propia copia de los precios en
// supabase/functions/create-checkout/index.ts (también en pesos). Mantén ambas
// listas iguales (mismos "id" y mismos precios); el servidor es quien manda al cobrar.

export type Category = "tecnologia" | "belleza" | "estilo-de-vida";

export type Product = {
  id: string;
  name: string;
  description: string;
  price: number; // pesos MXN
  category: Category;
};

export const CATEGORY_LABEL: Record<Category, string> = {
  tecnologia: "Tecnología",
  belleza: "Belleza",
  "estilo-de-vida": "Estilo de vida",
};

export const PRODUCTS: Product[] = [
  { id: "tec-audifonos", name: "Audífonos inalámbricos", description: "Bluetooth, con estuche de carga.", price: 599, category: "tecnologia" },
  { id: "tec-cargador", name: "Cargador rápido USB-C", description: "Para celular y tableta.", price: 349, category: "tecnologia" },
  { id: "bel-serum", name: "Sérum facial", description: "Hidratación diaria para todo tipo de piel.", price: 429, category: "belleza" },
  { id: "bel-fragancia", name: "Fragancia de autor", description: "Frasco de 50 ml.", price: 799, category: "belleza" },
  { id: "vida-vela", name: "Vela aromática", description: "Cera vegetal, 40 horas de duración.", price: 249, category: "estilo-de-vida" },
  { id: "vida-organizador", name: "Organizador de escritorio", description: "Madera y metal, tres compartimentos.", price: 389, category: "estilo-de-vida" },
  { id: "prueba-2", name: "Producto de prueba", description: "Solo para probar el pago. Se quitará antes del lanzamiento.", price: 2, category: "estilo-de-vida" },
];

export const MAX_QTY = 10;

export const formatMXN = (n: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n);

// Texto que aparece bajo el total del carrito. Ajústalo a tu política de envíos.
export const SHIPPING_NOTE = "El costo de envío se confirma después del pedido.";
