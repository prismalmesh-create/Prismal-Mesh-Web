// Utilidades para mostrar descripciones largas de forma ordenada.

// Emojis (sin la bandera /u para no depender del target de TypeScript).
const EMOJI = /[\u2600-\u27BF\uFE0F\u200D]|\uD83C[\uDC00-\uDFFF]|\uD83D[\uDC00-\uDFFF]|\uD83E[\uDC00-\uDFFF]/g;
const PROMO = /precio especial|lanzamiento|unidades limitadas|oferta|apertura/i;

const limpiar = (t: string) => t.replace(EMOJI, "").replace(/\s+/g, " ").trim();
const frases = (t: string) => (t.match(/[^.!?]+[.!?]*/g) ?? []).map((x) => x.trim()).filter(Boolean);

/** Una sola frase corta para las tarjetas del catálogo. */
export function resumen(text: string, max = 90) {
  const parts = frases(limpiar(text.replace(/[•·]/g, ". ")));
  const info = parts.filter((x) => !PROMO.test(x));
  let out = (info[0] ?? parts[0] ?? "").replace(/[.\s]+$/, "");
  if (out.length > max) out = out.slice(0, max).replace(/\s+\S*$/, "") + "…";
  return { text: out, promo: info.length < parts.length };
}

/** Separa la descripción en: aviso promocional, texto principal y lista de puntos (•). */
export function parseDescripcion(text: string) {
  const [first, ...bullets] = text.split("•");
  const parts = frases(first.replace(EMOJI, ""));
  return {
    promo: parts.filter((x) => PROMO.test(x)).join(" ").trim(),
    intro: parts.filter((x) => !PROMO.test(x)).join(" ").trim(),
    puntos: bullets.map((b) => limpiar(b)).filter(Boolean),
  };
}
