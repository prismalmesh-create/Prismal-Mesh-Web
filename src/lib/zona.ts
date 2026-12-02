// Zona de entrega y consulta de códigos postales y colonias.
//
// Los datos vienen de SEPOMEX a través de la API pública de Postali
// (https://postali.app/api), que no requiere clave, permite llamadas desde el
// navegador y se actualiza cada semana. Si la API no responde, el formulario
// pasa a captura manual y no se bloquea la compra.

export const ESTADO = "Puebla";
export const ESTADO_SLUG = "puebla";

// Municipios donde se entrega. Para ampliar la zona agrega el nombre aquí
// (y también en ZONA de supabase/functions/create-checkout/index.ts).
// Ejemplos de municipios vecinos: "Amozoc", "Quecholac", "Los Reyes de Juárez".
export const MUNICIPIOS_ZONA = ["Tepeaca", "Tecamachalco", "Acatzingo"];

const API = "https://postali.app/api/v1/mx";

export type Muni = { nombre: string; slug: string };
export type Colonia = { nombre: string; tipo: string; cp: string };
export type CpInfo = { cp: string; estado: string; municipio: string; colonias: Colonia[] };

export const norm = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

export const enZona = (municipio: string) =>
  MUNICIPIOS_ZONA.some((m) => norm(m) === norm(municipio));

export const ZONA_TEXTO = (() => {
  const m = MUNICIPIOS_ZONA;
  return m.length > 1 ? `${m.slice(0, -1).join(", ")} y ${m[m.length - 1]}` : m[0];
})();

const cache = new Map<string, Promise<unknown>>();

async function getJson<T>(path: string): Promise<T | null> {
  const hit = cache.get(path);
  if (hit) return hit as Promise<T | null>;
  const p = (async () => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 7000);
    try {
      const res = await fetch(`${API}${path}`, { signal: ctrl.signal });
      if (res.status === 404 || res.status === 400) return null; // no existe
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as T;
    } finally {
      clearTimeout(timer);
    }
  })();
  // Si falla la red no se guarda en caché, para poder reintentar.
  p.catch(() => cache.delete(path));
  cache.set(path, p);
  return p;
}

const byName = (a: { nombre: string }, b: { nombre: string }) =>
  a.nombre.localeCompare(b.nombre, "es");

/** Municipios de la zona, con el nombre y el slug oficiales de la API. */
export async function getMunicipios(): Promise<Muni[]> {
  const data = await getJson<{ municipios?: { nombre: string; slug: string }[] }>(
    `/estado/${ESTADO_SLUG}/municipios`
  );
  const all = data?.municipios ?? [];
  return all
    .filter((m) => enZona(m.nombre))
    .map((m) => ({ nombre: m.nombre, slug: m.slug }))
    .sort(byName);
}

/** Colonias y pueblos de un municipio, con su código postal. */
export async function getColonias(slug: string): Promise<Colonia[]> {
  const data = await getJson<{ colonias?: { cp: string; nombre: string; tipo?: string }[] }>(
    `/municipio/${ESTADO_SLUG}/${encodeURIComponent(slug)}`
  );
  return (data?.colonias ?? [])
    .map((c) => ({ nombre: c.nombre, tipo: c.tipo ?? "", cp: c.cp }))
    .sort(byName);
}

/** Estado, municipio y colonias de un código postal. null si no existe. */
export async function lookupCP(cp: string): Promise<CpInfo | null> {
  const data = await getJson<{
    cp: string;
    estado: string;
    municipio: string;
    asentamientos?: { nombre: string; tipo?: string }[];
  }>(`/cp/${cp}`);
  if (!data) return null;
  return {
    cp: data.cp ?? cp,
    estado: data.estado,
    municipio: data.municipio,
    colonias: (data.asentamientos ?? [])
      .map((a) => ({ nombre: a.nombre, tipo: a.tipo ?? "", cp }))
      .sort(byName),
  };
}
