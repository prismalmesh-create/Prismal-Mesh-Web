// Tipos y utilidades del catálogo. Los productos, precios y stock YA NO se escriben
// aquí: viven en la tabla "products" de Supabase y se editan desde /admin.

export type Category = "tecnologia" | "belleza" | "estilo-de-vida";

export type Product = {
  id: string;
  name: string;
  description: string;
  price: number; // pesos MXN
  category: Category;
  images: string[]; // la primera es la foto principal
  stock: number;
};

export const CATEGORY_LABEL: Record<Category, string> = {
  tecnologia: "Tecnología",
  belleza: "Belleza",
  "estilo-de-vida": "Estilo de vida",
};

export const MAX_QTY = 10;

export const formatMXN = (n: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n);

// Envío: $80 en compras menores a $399; desde $399 es gratis.
// IMPORTANTE: el servidor cobra con su propia copia de estos valores
// (supabase/functions/create-checkout/index.ts). Si los cambias, cámbialos en los dos lados.
export const SHIPPING_FEE = 80;
export const FREE_SHIPPING_FROM = 399;
export const shippingFor = (subtotal: number) =>
  subtotal > 0 && subtotal < FREE_SHIPPING_FROM ? SHIPPING_FEE : 0;
