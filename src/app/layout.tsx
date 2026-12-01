import type { Metadata } from "next";
import "./globals.css";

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
      <body>{children}</body>
    </html>
  );
}
