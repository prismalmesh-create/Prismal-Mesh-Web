import type { Metadata } from "next";
import "./globals.css";
import { CartProvider } from "@/components/CartProvider";
import { CartDrawer } from "@/components/CartUI";

export const metadata: Metadata = {
  title: "Prismal Mesh | Tecnología, belleza y estilo de vida",
  description:
    "Tienda en línea con productos seleccionados de tecnología, belleza y estilo de vida para tu día a día.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body>
        <CartProvider>
          {children}
          <CartDrawer />
        </CartProvider>
      </body>
    </html>
  );
}
