import type { Metadata } from "next";
import ProveedorApp from "@/components/admin/ProveedorApp";

export const metadata: Metadata = {
  title: "Aliados | Prismal Mesh",
  robots: { index: false, follow: false },
};

export default function ProveedorPage() {
  return <ProveedorApp />;
}
