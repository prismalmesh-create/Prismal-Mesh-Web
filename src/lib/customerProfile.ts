// Datos de entrega guardados localmente en el dispositivo para compras más rápidas sin crear cuenta.

export type SavedCustomer = {
  name: string;
  email: string;
  phone: string;
  punto: string;
};

const KEY = "prismal-customer";

function cleanStr(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

export function sanitizeSavedCustomer(
  raw: unknown,
  validPuntos: readonly string[],
): SavedCustomer | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const name = cleanStr(r.name, 100);
  const email = cleanStr(r.email, 120).toLowerCase();
  const phone = cleanStr(r.phone, 24);
  const rawPunto = cleanStr(r.punto, 64);
  const punto = validPuntos.includes(rawPunto) ? rawPunto : "";
  if (!name && !email && !phone && !punto) return null;
  return { name, email, phone, punto };
}

export function loadSavedCustomer(validPuntos: readonly string[]): SavedCustomer | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    return sanitizeSavedCustomer(JSON.parse(raw), validPuntos);
  } catch {
    return null;
  }
}

export function saveCustomerProfile(customer: SavedCustomer): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        name: customer.name.trim().slice(0, 100),
        email: customer.email.trim().toLowerCase().slice(0, 120),
        phone: customer.phone.trim().slice(0, 24),
        punto: customer.punto.trim().slice(0, 64),
      }),
    );
  } catch {
    /* ignorar cuota llena o modo privado */
  }
}

export function clearCustomerProfile(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignorar */
  }
}
