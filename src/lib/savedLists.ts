// Listas locales de productos guardados (favoritos y vistos recientemente) sin necesidad de cuenta.

export const MAX_FAVORITES = 50;
export const MAX_RECENT = 10;

export function sanitizeIdList(raw: unknown, max: number): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const id = item.trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length >= max) break;
  }
  return out;
}

export function toggleId(list: string[], id: string, max: number): string[] {
  const clean = id.trim();
  if (!clean) return list;
  if (list.includes(clean)) return list.filter((x) => x !== clean);
  return [clean, ...list].slice(0, max);
}

export function pushRecentId(list: string[], id: string, max: number): string[] {
  const clean = id.trim();
  if (!clean) return list;
  return [clean, ...list.filter((x) => x !== clean)].slice(0, max);
}
