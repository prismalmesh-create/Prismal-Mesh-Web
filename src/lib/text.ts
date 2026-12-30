// Utilidades compartidas de normalización de texto y teléfonos mexicanos.

/** Quita acentos/diacríticos y pasa a minúsculas para búsquedas y slugs. */
export function normalizar(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/** Normaliza teléfonos mexicanos aceptando espacios, guiones y prefijos +52 / 521. */
export function normalizeMxPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("52")) return digits.slice(2);
  if (digits.length === 13 && digits.startsWith("521")) return digits.slice(3);
  return digits;
}

export function isValidMxPhone(raw: string): boolean {
  return /^\d{10}$/.test(normalizeMxPhone(raw));
}
