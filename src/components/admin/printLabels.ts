"use client";

// Etiquetas imprimibles estilo Mercado Libre + Hoja de surtido (página 2):
// - Página 1 (Etiqueta para la bolsa): solo lo estrictamente necesario — Logotipo + PRISMAL MESH,
//   folio grande, código de ruta del punto (TEP/SNZ/TEC) + fecha, nombre completo del cliente,
//   QR de consulta (sin PIN) y letra de clasificación rápida (T/S/M).
//   Cero teléfonos, cero precios, cero productos en la bolsa, cero /punto/ y sin aviso de pagado.
// - Página 2 (Hoja de surtido — uso interno): tabla Identificación | Producto con casillas [ ]
//   para empacar sin errores y sin exponer el contenido en el exterior del paquete.

import { puntoPorId, type Punto } from "@/lib/puntos";
import { buildLabelQrPayload, generateQrDataUrl } from "@/lib/qr";
import type { Order } from "./OrdersPanel";

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function numericDate(iso: string): string {
  const d = new Date(iso);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function routeMeta(pt: Punto | undefined, fallbackCity: string): { code: string; letter: string; hub: string; line: string } {
  if (!pt) {
    const city = (fallbackCity || "ENT").trim().toUpperCase();
    return {
      code: city.slice(0, 3) || "ENT",
      letter: city.slice(0, 1) || "E",
      hub: city || "ENTREGA",
      line: city || "Entrega",
    };
  }
  switch (pt.id) {
    case "tepeaca":
      return {
        code: "TEP",
        letter: "T",
        hub: (pt.negocio || pt.lugar).toUpperCase(),
        line: `${pt.negocio} · ${pt.lugar}`,
      };
    case "san-nicolas":
      return {
        code: "SNZ",
        letter: "S",
        hub: "MOSTRADOR PRISMAL",
        line: `${pt.negocio} · ${pt.lugar}`,
      };
    case "tecamachalco":
      return {
        code: "TEC",
        letter: "M",
        hub: (pt.negocio || pt.lugar).toUpperCase(),
        line: pt.negocio ? `${pt.negocio} · ${pt.lugar}` : pt.lugar,
      };
    default: {
      const clean = pt.lugar.trim().toUpperCase();
      return {
        code: clean.slice(0, 3) || "PTO",
        letter: clean.slice(0, 1) || "P",
        hub: (pt.negocio || pt.lugar).toUpperCase(),
        line: pt.negocio ? `${pt.negocio} · ${pt.lugar}` : pt.lugar,
      };
    }
  }
}

export async function printOrderLabels(orders: Order[]): Promise<boolean> {
  if (orders.length === 0) return false;
  const win = window.open("", "_blank", "width=1080,height=780");
  if (!win) return false;

  const logoUrl = `${window.location.origin}/logo-mark.png`;

  const prepared = await Promise.all(
    orders.map(async (o) => {
      const f = o.id.slice(0, 6).toUpperCase();
      const pt = puntoPorId(o.customer.punto ?? (o.customer.delivery === "recoger" ? "san-nicolas" : ""));
      const qrData = await generateQrDataUrl(buildLabelQrPayload(f), 220);
      const clientName = o.customer.name?.trim() || "Cliente";
      const route = routeMeta(pt, o.customer.city ?? "");
      const dateStr = numericDate(o.created_at);
      return { o, f, qrData, clientName, route, dateStr };
    }),
  );

  const cardsHtml = prepared
    .map(
      ({ f, qrData, clientName, route, dateStr }) => `
        <article class="label">
          <header class="hdr">
            <img src="${esc(logoUrl)}" alt="Prismal Mesh" class="logo" />
            <div class="hdr-txt">
              <div class="brand-name">PRISMAL MESH</div>
              <div class="envio-line">prismalmesh.com</div>
            </div>
          </header>

          <section class="folio-band">
            <div class="folio-big">#${esc(f)}</div>
          </section>

          <section class="route-band">
            <div class="route-left">
              <div class="route-row">
                <span class="route-code">${esc(route.code)}</span>
                <span class="route-box">${esc(route.letter)}</span>
              </div>
              <div class="route-hub">${esc(route.hub)}</div>
            </div>
            <div class="route-right">
              <div class="meta-k">Fecha:</div>
              <div class="meta-v">${esc(dateStr)}</div>
            </div>
          </section>

          <section class="dest-band">
            <div class="dest-left">
              <div class="kicker">Entrega a</div>
              <div class="client-name">${esc(clientName)}</div>
              <div class="dest-point">${esc(route.line)}</div>
            </div>
            <div class="dest-right">
              <img src="${qrData}" alt="QR #${esc(f)}" class="qr" />
              <div class="zone-tag">${esc(route.letter)}</div>
            </div>
          </section>
        </article>`,
    )
    .join("\n");

  const pickingRowsHtml = prepared
    .map(({ o, f, clientName, route }) => {
      const itemsHtml = (o.items ?? [])
        .map(
          (it) => `
            <div class="pick-item">
              <span class="chk" aria-hidden="true"></span>
              <div>
                <div class="pick-prod">${esc(it.name)}</div>
                <div class="pick-qty">Cantidad: ${it.qty}</div>
              </div>
            </div>`,
        )
        .join("");

      return `
        <tr>
          <td class="col-id">
            <div class="pick-folio">#${esc(f)}</div>
            <div class="pick-client">${esc(clientName)}</div>
            <div class="pick-point">${esc(route.line)}</div>
          </td>
          <td class="col-prod">${itemsHtml || '<span class="pick-qty">Sin artículos registrados</span>'}</td>
        </tr>`;
    })
    .join("\n");

  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Etiquetas Prismal Mesh (${orders.length})</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      background: #eceae4;
      color: #111;
      padding: 16px;
    }
    .toolbar {
      max-width: 1020px;
      margin: 0 auto 16px;
      background: #111;
      color: #f7f4ee;
      padding: 12px 16px;
      border-radius: 12px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .toolbar-title { font-size: 14px; font-weight: 700; }
    .toolbar-sub { font-size: 12px; color: #c5a059; }
    .toolbar-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .tbtn {
      border: 1px solid rgba(197,160,89,0.5);
      background: transparent;
      color: #f7f4ee;
      padding: 7px 13px;
      border-radius: 999px;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
    }
    .tbtn.active { background: #c5a059; color: #111; border-color: #c5a059; }
    .tbtn.primary { background: #f7f4ee; color: #111; border-color: #f7f4ee; }

    /* ===== MODO 1 (DEFAULT): CARTA HORIZONTAL · 3 POR HOJA (ESTILO MERCADO LIBRE) ===== */
    .sheet {
      max-width: 279mm;
      margin: 0 auto;
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 5mm;
      background: #fff;
      padding: 6mm;
      page: labels;
    }
    body.compact .sheet {
      max-width: 215mm;
      grid-template-columns: repeat(2, 1fr);
      gap: 5mm;
    }
    body.thermal .sheet {
      max-width: 102mm;
      grid-template-columns: 1fr;
      gap: 4mm;
      padding: 2mm;
    }

    .label {
      border: 1.5px solid #111;
      background: #fff;
      display: flex;
      flex-direction: column;
      break-inside: avoid;
      page-break-inside: avoid;
      min-height: 98mm;
    }
    body.compact .label { min-height: auto; }
    body.thermal .label {
      min-height: 120mm;
      page-break-after: always;
    }

    /* Bloque 1: Marca */
    .hdr {
      display: flex;
      align-items: center;
      gap: 9px;
      padding: 9px 11px;
      border-bottom: 1.5px solid #111;
    }
    .logo {
      width: 34px;
      height: 34px;
      object-fit: contain;
      border: 1.5px solid #111;
      border-radius: 6px;
      padding: 2px;
      background: #111;
      flex-shrink: 0;
    }
    .hdr-txt { min-width: 0; }
    .brand-name { font-size: 13px; font-weight: 900; letter-spacing: 0.08em; line-height: 1.1; }
    .envio-line { font-size: 10.5px; color: #555; margin-top: 2px; }

    /* Bloque 2: Folio protagonista */
    .folio-band {
      padding: 11px 10px;
      border-bottom: 1.5px solid #111;
      text-align: center;
    }
    .folio-big {
      font-family: "Courier New", ui-monospace, monospace;
      font-size: 36px;
      font-weight: 900;
      letter-spacing: 0.08em;
      line-height: 1;
    }

    /* Bloque 3: Ruta / Punto + Fecha (estilo 511 [E] de ML) */
    .route-band {
      display: grid;
      grid-template-columns: 1fr auto;
      border-bottom: 1.5px solid #111;
    }
    .route-left {
      padding: 10px 11px;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }
    .route-row { display: flex; align-items: center; gap: 7px; }
    .route-code { font-size: 26px; font-weight: 900; letter-spacing: 0.03em; line-height: 1; }
    .route-box {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 28px;
      height: 28px;
      border: 2.5px solid #111;
      font-size: 18px;
      font-weight: 900;
      line-height: 1;
    }
    .route-hub {
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.05em;
      color: #222;
      margin-top: 5px;
    }
    .route-right {
      padding: 10px 13px;
      border-left: 1.5px solid #111;
      display: flex;
      flex-direction: column;
      justify-content: center;
      min-width: 96px;
    }
    .meta-k { font-size: 9.5px; color: #555; }
    .meta-v { font-size: 12px; font-weight: 800; margin-top: 1px; white-space: nowrap; }

    /* Bloque 4: Destinatario + QR + Letra de ruta (estilo pie de ML) */
    .dest-band {
      padding: 11px;
      display: grid;
      grid-template-columns: 1fr 84px;
      gap: 10px;
      align-items: center;
      flex: 1;
    }
    .kicker {
      font-size: 8.5px;
      font-weight: 800;
      letter-spacing: 0.09em;
      text-transform: uppercase;
      color: #555;
    }
    .client-name {
      font-size: 14.5px;
      font-weight: 800;
      line-height: 1.22;
      margin-top: 3px;
      word-break: break-word;
    }
    .dest-point {
      font-size: 11px;
      color: #333;
      margin-top: 6px;
      line-height: 1.25;
    }
    .dest-right {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
    }
    .qr { width: 82px; height: 82px; image-rendering: pixelated; display: block; }
    .zone-tag {
      width: 82px;
      background: #111;
      color: #fff;
      text-align: center;
      font-size: 15px;
      font-weight: 900;
      padding: 2px 0;
      letter-spacing: 0.06em;
    }

    /* Ajustes modo compacto 6/hoja */
    body.compact .folio-band { padding: 7px 8px; }
    body.compact .folio-big { font-size: 28px; }
    body.compact .route-code { font-size: 22px; }
    body.compact .dest-band { grid-template-columns: 1fr 74px; padding: 9px 10px; }
    body.compact .qr { width: 72px; height: 72px; }
    body.compact .zone-tag { width: 72px; font-size: 13px; }
    body.compact .client-name { font-size: 13.5px; }

    /* Ajustes térmica 4x6" */
    body.thermal .logo { width: 42px; height: 42px; }
    body.thermal .folio-big { font-size: 44px; }
    body.thermal .route-code { font-size: 32px; }
    body.thermal .route-box { min-width: 34px; height: 34px; font-size: 21px; }
    body.thermal .dest-band { grid-template-columns: 1fr 102px; }
    body.thermal .qr { width: 100px; height: 100px; }
    body.thermal .zone-tag { width: 100px; font-size: 17px; }
    body.thermal .client-name { font-size: 17px; }

    /* ===== PÁGINA 2: HOJA DE SURTIDO / EMPAQUE (ESTILO ML) ===== */
    .picking {
      max-width: 215mm;
      margin: 20px auto 0;
      background: #fff;
      padding: 12mm 10mm;
      page: picking;
      break-before: page;
      page-break-before: always;
    }
    body.no-picking .picking { display: none !important; }
    .pick-hdr {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding-bottom: 10px;
    }
    .pick-title { font-size: 12.5px; font-weight: 700; color: #555; }
    .pick-brand { display: flex; align-items: center; gap: 7px; }
    .pick-brand img {
      width: 24px;
      height: 24px;
      border-radius: 5px;
      background: #111;
      padding: 2px;
    }
    .pick-brand span { font-size: 12px; font-weight: 900; letter-spacing: 0.08em; }
    .pick-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 6px;
    }
    .pick-table thead th {
      background: #8c8c8c;
      color: #fff;
      text-align: left;
      padding: 7px 10px;
      font-size: 12px;
      font-weight: 700;
    }
    .pick-table tbody td {
      padding: 10px;
      border-bottom: 1px solid #d4d4d4;
      vertical-align: top;
    }
    .col-id { width: 38%; }
    .pick-folio {
      font-family: "Courier New", ui-monospace, monospace;
      font-size: 14px;
      font-weight: 900;
    }
    .pick-client { font-size: 12.5px; font-weight: 600; margin-top: 2px; color: #222; }
    .pick-point { font-size: 11px; color: #666; margin-top: 2px; }
    .pick-item {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      margin-bottom: 7px;
    }
    .pick-item:last-child { margin-bottom: 0; }
    .chk {
      width: 15px;
      height: 15px;
      border: 1.8px solid #222;
      border-radius: 2px;
      display: inline-block;
      margin-top: 2px;
      flex-shrink: 0;
    }
    .pick-prod { font-size: 12.5px; font-weight: 700; line-height: 1.25; }
    .pick-qty { font-size: 11.5px; color: #444; margin-top: 1px; }

    @page labels { size: letter landscape; margin: 7mm; }
    @page picking { size: letter portrait; margin: 10mm; }

    @media print {
      body { background: #fff; padding: 0; }
      .toolbar { display: none !important; }
      .sheet { padding: 0; max-width: none; gap: 4mm; }
      .picking { margin: 0; padding: 0; max-width: none; }
      body.compact .sheet { page: picking; }
      body.thermal .sheet { page: auto; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div>
      <div class="toolbar-title">Etiquetas Prismal Mesh (${orders.length})</div>
      <div class="toolbar-sub">Formato estilo Mercado Libre · Hoja 1: etiquetas · Hoja 2: lista de surtido</div>
    </div>
    <div class="toolbar-actions">
      <button type="button" id="btn-ml" class="tbtn active" onclick="setMode('ml')">Carta 3/hoja (estilo ML)</button>
      <button type="button" id="btn-compact" class="tbtn" onclick="setMode('compact')">Carta 6/hoja</button>
      <button type="button" id="btn-thermal" class="tbtn" onclick="setMode('thermal')">Térmica 4×6"</button>
      <button type="button" id="btn-pick" class="tbtn active" onclick="togglePicking()">☑ Hoja de surtido</button>
      <button type="button" class="tbtn primary" onclick="window.print()">🖨️ Imprimir / PDF</button>
    </div>
  </div>

  <main class="sheet">
    ${cardsHtml}
  </main>

  <section class="picking">
    <header class="pick-hdr">
      <div class="pick-title">Hoja de surtido y empaque · Uso interno (no pegar en el paquete)</div>
      <div class="pick-brand">
        <img src="${esc(logoUrl)}" alt="Prismal Mesh" />
        <span>PRISMAL MESH</span>
      </div>
    </header>
    <table class="pick-table">
      <thead>
        <tr>
          <th>Identificación</th>
          <th>Producto</th>
        </tr>
      </thead>
      <tbody>
        ${pickingRowsHtml}
      </tbody>
    </table>
  </section>

  <script>
    function setMode(m) {
      document.body.classList.toggle('compact', m === 'compact');
      document.body.classList.toggle('thermal', m === 'thermal');
      document.getElementById('btn-ml').classList.toggle('active', m === 'ml');
      document.getElementById('btn-compact').classList.toggle('active', m === 'compact');
      document.getElementById('btn-thermal').classList.toggle('active', m === 'thermal');
      if (m === 'thermal') {
        document.body.classList.add('no-picking');
        updatePickBtn();
      }
    }
    function togglePicking() {
      document.body.classList.toggle('no-picking');
      updatePickBtn();
    }
    function updatePickBtn() {
      var off = document.body.classList.contains('no-picking');
      var btn = document.getElementById('btn-pick');
      btn.classList.toggle('active', !off);
      btn.textContent = off ? '☐ Hoja de surtido' : '☑ Hoja de surtido';
    }
  </script>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}
