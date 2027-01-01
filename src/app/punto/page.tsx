import type { Metadata } from "next";
import PuntoApp from "@/components/punto/PuntoApp";

export const metadata: Metadata = {
  title: "Mostrador de punto | Prismal Mesh",
  robots: { index: false, follow: false },
};

export default function PuntoPage() {
  return <PuntoApp />;
}
