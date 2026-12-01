import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Prismal Mesh",
  description:
    "Prismal Mesh diseña y desarrolla sitios y productos web a medida: diseño, código y lanzamiento en un solo equipo.",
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
