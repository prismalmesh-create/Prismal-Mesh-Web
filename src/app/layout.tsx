import type { Metadata } from "next";
import "./globals.css";
import { CartProvider } from "@/components/CartProvider";
import { CatalogProvider } from "@/components/CatalogProvider";
import { CartDrawer } from "@/components/CartUI";

const DESCRIPTION =
  "Tienda en línea con productos seleccionados de tecnología, belleza y estilo de vida para tu día a día.";

export const metadata: Metadata = {
  metadataBase: new URL("https://prismalmesh.com"),
  title: "Prismal Mesh | Tecnología, belleza y estilo de vida",
  description: DESCRIPTION,
  openGraph: {
    title: "Prismal Mesh",
    description: DESCRIPTION,
    siteName: "Prismal Mesh",
    locale: "es_MX",
    type: "website",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Prismal Mesh" }],
  },
  twitter: { card: "summary_large_image", images: ["/og.png"] },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body>
        <CatalogProvider>
          <CartProvider>
            {children}
            <CartDrawer />
          </CartProvider>
        </CatalogProvider>
      </body>
    </html>
  );
}
