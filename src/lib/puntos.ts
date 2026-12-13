// Puntos de recogida de Prismal Mesh. Ya no hay entrega a domicilio: el cliente compra en línea
// y recoge su pedido en uno de estos puntos. El repartidor lleva los paquetes de San Nicolás
// a los negocios asociados.
//
// PARA ACTIVAR UN PUNTO: llena negocio, direccion y horario, y cambia activo a true.
// Debe coincidir con PUNTOS en supabase/functions/create-checkout/index.ts (id, activo y cobra).

import { FREE_SHIPPING_FROM, SHIPPING_FEE, formatMXN } from "./products";

export type Punto = {
  id: string;
  lugar: string; // nombre corto: "San Nicolás", "Tepeaca"…
  negocio: string; // nombre del negocio donde se recoge
  direccion: string; // se publica; vacío = se manda por WhatsApp (punto privado)
  horario: { dias: string; horas: string }[];
  nota?: string;
  cobra: boolean; // true = cuesta SHIPPING_FEE si la compra es menor a FREE_SHIPPING_FROM
  activo: boolean;
};

export const PUNTOS: Punto[] = [
  {
    id: "san-nicolas",
    lugar: "San Nicolás",
    negocio: "Mostrador Prismal Mesh",
    direccion: "", // privado: la ubicación exacta se manda por WhatsApp
    horario: [
      { dias: "Lunes, jueves y viernes", horas: "4:00 a 8:00 pm" },
      { dias: "Miércoles", horas: "5:00 a 8:00 pm" },
      // Sábado y domingo: pendiente de confirmar.
    ],
    nota: "Martes cerrado.",
    cobra: false,
    activo: true,
  },
  {
    id: "tepeaca",
    lugar: "Tepeaca",
    negocio: "", // pendiente: nombre del negocio asociado
    direccion: "", // pendiente
    horario: [], // pendiente
    cobra: true,
    activo: false,
  },
  {
    id: "tecamachalco",
    lugar: "Tecamachalco",
    negocio: "", // pendiente
    direccion: "", // pendiente
    horario: [], // pendiente
    cobra: true,
    activo: false,
  },
];

export const puntosActivos = PUNTOS.filter((p) => p.activo);
export const puntoPorId = (id: string) => PUNTOS.find((p) => p.id === id);
export const hayCostoRecogida = puntosActivos.some((p) => p.cobra);

export const costoPunto = (p: Punto | undefined, subtotal: number) =>
  p && p.cobra && subtotal > 0 && subtotal < FREE_SHIPPING_FROM ? SHIPPING_FEE : 0;

// "San Nicolás", "San Nicolás o Tepeaca", "San Nicolás, Tepeaca o Tecamachalco"
export const LUGARES_TEXTO = (() => {
  const l = puntosActivos.map((p) => p.lugar);
  return l.length <= 1 ? l.join("") : `${l.slice(0, -1).join(", ")} o ${l[l.length - 1]}`;
})();

export const costoTexto = (p: Punto) =>
  p.cobra ? `Gratis desde ${formatMXN(FREE_SHIPPING_FROM)} · si no, ${formatMXN(SHIPPING_FEE)}` : "Siempre gratis";

// Resumen corto para avisos: "Recoge gratis en San Nicolás" / "… gratis desde $199 en Tepeaca y Tecamachalco"
export const RESUMEN_RECOGIDA = (() => {
  const gratis = puntosActivos.filter((p) => !p.cobra).map((p) => p.lugar);
  const conCosto = puntosActivos.filter((p) => p.cobra).map((p) => p.lugar);
  const partes = [];
  if (gratis.length) partes.push(`Recoge gratis en ${gratis.join(" y ")}`);
  if (conCosto.length) partes.push(`gratis desde $${FREE_SHIPPING_FROM} en ${conCosto.join(" y ")}`);
  return partes.join(" · ");
})();
