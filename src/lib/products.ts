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

// Texto que aparece bajo el total del carrito. Ajústalo a tu política de envíos.
export const SHIPPING_NOTE = "El costo de envío se confirma después del pedido.";
