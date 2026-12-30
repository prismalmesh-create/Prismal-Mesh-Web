// Fotos de productos: reducción de tamaño, blanqueo del fondo y revisión de la foto de portada.
// Regla de la tienda: la PORTADA (primera foto) debe ser el producto sobre blanco puro y sin sombras.
// Todo se hace en el navegador (sin servicios externos).

export type Revision = {
  fondo: number; // % del borde que es blanco puro (0–100)
  sombra: number; // % de la imagen con grises claros típicos de sombra (0–100)
  ocupa: number; // % del cuadro que ocupa el producto (0–100)
  ok: boolean; // fondo blanco puro (requisito)
  avisos: string[]; // explicación en lenguaje sencillo
};

const BLANCO = 250; // a partir de aquí se considera blanco puro
const CASI_BLANCO = 226; // fondos de foto de celular (gris muy claro) que se pueden blanquear
const NEUTRO = 18; // diferencia máxima entre R, G y B para considerarlo "sin color"

function canvasDe(bmp: ImageBitmap, max: number) {
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bmp.width * scale));
  c.height = Math.max(1, Math.round(bmp.height * scale));
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("canvas");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  return { c, ctx };
}

// Convierte en blanco puro los pixeles casi blancos y sin color (fondo de cartulina, sombras muy suaves).
// No toca los colores del producto.
function blanquear(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const mn = Math.min(r, g, b), mx = Math.max(r, g, b);
    if (mn >= CASI_BLANCO && mx - mn <= NEUTRO) {
      d[i] = d[i + 1] = d[i + 2] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

// Reduce la foto (máx. 1400 px, JPG). Con blanquear=true limpia el fondo casi blanco.
export async function prepararFoto(file: Blob, opts: { blanquear: boolean; max?: number }): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  try {
    const { c, ctx } = canvasDe(bmp, opts.max ?? 1400);
    if (opts.blanquear) blanquear(ctx, c.width, c.height);
    return await new Promise<Blob>((resolve, reject) =>
      c.toBlob((b) => (b ? resolve(b) : reject(new Error("blob"))), "image/jpeg", 0.88)
    );
  } finally {
    bmp.close();
  }
}

// Revisa si una foto sirve como portada.
export async function revisarPortada(src: Blob | string): Promise<Revision> {
  const blob = typeof src === "string" ? await (await fetch(src, { mode: "cors" })).blob() : src;
  const bmp = await createImageBitmap(blob);
  let w = 0;
  let h = 0;
  let d: Uint8ClampedArray;
  try {
    const { c, ctx } = canvasDe(bmp, 240);
    w = c.width;
    h = c.height;
    d = ctx.getImageData(0, 0, w, h).data;
  } finally {
    bmp.close();
  }
  const banda = Math.max(2, Math.round(Math.min(w, h) * 0.05));

  let borde = 0, bordeBlanco = 0, sombra = 0, total = 0;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const r = d[i], g = d[i + 1], b = d[i + 2];
      const mn = Math.min(r, g, b), mx = Math.max(r, g, b);
      const blanco = mn >= BLANCO;
      const enBorde = x < banda || y < banda || x >= w - banda || y >= h - banda;
      total++;
      if (enBorde) {
        borde++;
        if (blanco) bordeBlanco++;
      }
      if (!blanco) {
        if (x < x0) x0 = x;
        if (y < y0) y0 = y;
        if (x > x1) x1 = x;
        if (y > y1) y1 = y;
        // Sombra típica: gris claro sin color.
        if (mn >= 170 && mx - mn <= 10) sombra++;
      }
    }
  }
  const fondo = (bordeBlanco / borde) * 100;
  const pctSombra = (sombra / total) * 100;
  const ocupa = x1 >= 0 ? (((x1 - x0 + 1) * (y1 - y0 + 1)) / total) * 100 : 0;

  const avisos: string[] = [];
  const ok = fondo >= 97;
  if (!ok) avisos.push("El fondo no es blanco puro. Toma la foto sobre una cartulina blanca con buena luz, o activa “Blanquear fondo”.");
  if (pctSombra > 4) avisos.push("Parece que hay sombras grises junto al producto. Usa luz de frente o de ventana y evita la luz de arriba. (Si el producto es gris, ignora este aviso).");
  if (ocupa > 0 && ocupa < 35) avisos.push("El producto se ve pequeño. Acércate para que ocupe la mayor parte de la foto.");
  if (ocupa >= 99.5) avisos.push("El producto toca los bordes de la foto. Deja un poco de espacio blanco alrededor.");
  return { fondo: Math.round(fondo), sombra: Math.round(pctSombra * 10) / 10, ocupa: Math.round(ocupa), ok, avisos };
}
