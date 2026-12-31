// Tipos y utilidades del catálogo. Los productos, precios y stock YA NO se escriben
// aquí: viven en la tabla "products" de Supabase y se editan desde /admin.

export type Category = "tecnologia" | "belleza" | "estilo-de-vida";

export type Product = {
  id: string;
  name: string;
  description: string;
  price: number; // pesos MXN
  compareAtPrice?: number | null; // precio anterior (tachado) para mostrar % OFF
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

export function discountPercent(price: number, compareAt?: number | null): number {
  if (typeof compareAt !== "number" || !Number.isFinite(compareAt) || compareAt <= price || price <= 0) return 0;
  const pct = Math.round(((compareAt - price) / compareAt) * 100);
  return pct >= 5 ? pct : 0;
}

// Ya no hay envío a domicilio: el cliente recoge en un punto (ver src/lib/puntos.ts).
// Recoger en un punto asociado cuesta SHIPPING_FEE si la compra es menor a FREE_SHIPPING_FROM;
// en San Nicolás siempre es gratis.
// IMPORTANTE: el servidor cobra con su propia copia de estos valores
// (supabase/functions/create-checkout/index.ts). Si los cambias, cámbialos en los dos lados.
export const SHIPPING_FEE = 30;
export const FREE_SHIPPING_FROM = 199;
