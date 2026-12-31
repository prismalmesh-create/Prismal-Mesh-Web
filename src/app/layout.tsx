import type { Metadata, Viewport } from "next";
import "./globals.css";
import { CartProvider } from "@/components/CartProvider";
import { CatalogProvider } from "@/components/CatalogProvider";
import { SavedListsProvider } from "@/components/SavedListsProvider";
import { AddedToast, CartDrawer } from "@/components/CartUI";
import NativeBridge from "@/components/NativeBridge";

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

// El zoom con dos dedos se deja activo a propósito: ayuda a quien necesita letra más grande.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0E0E10",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        {/* Aplica "letra grande" antes de pintar para que la página no brinque. */}
        <script
          dangerouslySetInnerHTML={{
            __html: "try{if(localStorage.getItem('prismal-texto'))document.documentElement.classList.add('texto-grande')}catch(e){}",
          }}
        />
      </head>
      <body>
        <CatalogProvider>
          <SavedListsProvider>
            <CartProvider>
              <NativeBridge />
              {children}
              <CartDrawer />
              <AddedToast />
            </CartProvider>
          </SavedListsProvider>
        </CatalogProvider>
      </body>
    </html>
  );
}
