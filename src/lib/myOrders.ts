// Historial local de compras en este dispositivo (sin necesidad de crear cuenta).
// Guarda solo folio/id, teléfono, fecha y resumen para consultar el estado en vivo vía RPC consultar_pedido.

export type SavedOrderRef = {
  folio: string;
  orderId?: string;
  phone: string;
  createdAt: string;
  total?: number;
  punto?: string;
};

const KEY = "prismal-my-orders";
const MAX_SAVED = 20;

export function sanitizeSavedOrders(raw: unknown): SavedOrderRef[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: SavedOrderRef[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const x = item as Record<string, unknown>;
    if (typeof x.folio !== "string" || typeof x.phone !== "string") continue;
    const folio = x.folio.replace(/^#/, "").trim().toUpperCase().slice(0, 6);
    const phone = x.phone.trim();
    if (!/^[0-9A-F]{6}$/.test(folio) || !phone) continue;
    const key = `${folio}:${phone}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      folio,
      orderId: typeof x.orderId === "string" ? x.orderId : undefined,
      phone,
      createdAt: typeof x.createdAt === "string" ? x.createdAt : new Date().toISOString(),
      total: typeof x.total === "number" && Number.isFinite(x.total) ? x.total : undefined,
      punto: typeof x.punto === "string" ? x.punto : undefined,
    });
    if (out.length >= MAX_SAVED) break;
  }
  return out;
}

export function loadSavedOrders(): SavedOrderRef[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    return sanitizeSavedOrders(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveOrderRef(ref: SavedOrderRef): SavedOrderRef[] {
  const cleanFolio = ref.folio.replace(/^#/, "").trim().toUpperCase().slice(0, 6);
  const current = loadSavedOrders();
  const next: SavedOrderRef[] = [
    { ...ref, folio: cleanFolio },
    ...current.filter((x) => !(x.folio === cleanFolio && x.phone === ref.phone)),
  ].slice(0, MAX_SAVED);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* ignorar cuota llena */
  }
  return next;
}

export function removeOrderRef(folio: string, phone: string): SavedOrderRef[] {
  const next = loadSavedOrders().filter((x) => !(x.folio === folio && x.phone === phone));
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* ignorar */
  }
  return next;
}
