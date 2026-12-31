import type { Metadata } from "next";
import OrdersTracker from "@/components/OrdersTracker";

export const metadata: Metadata = {
  title: "Mis compras y seguimiento | Prismal Mesh",
  description: "Consulta el estado de tu pago y entrega en tiempo real con tu folio y teléfono.",
};

export default function PedidosPage() {
  return <OrdersTracker />;
}
