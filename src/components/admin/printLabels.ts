"use client";

// Etiquetas imprimibles minimalistas y ahorradoras de tinta:
// Solo lo estrictamente necesario (Logotipo + PRISMAL MESH + fecha, destino corto, folio + QR de consulta sin PIN, nombre corto).
// Cero teléfonos, cero precios, cero cantidad/lista de piezas, cero rutas internas (/punto/) y sin aviso redundante de pagado.

import { puntoPorId } from "@/lib/puntos";
import { buildLabelQrPayload, generateQrDataUrl, shortenRecipientName } from "@/lib/qr";
import type { Order } from "./OrdersPanel";

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function shortDate(iso: string): string {
  return new Date(iso)
    .toLocaleDateString("es-MX", { day: "2-digit", month: "short", year: "numeric" })
    .toUpperCase();
}

export async function printOrderLabels(orders: Order[]): Promise<boolean> {
  if (orders.length === 0) return false;
  const win = window.open("", "_blank", "width=960,height=740");
  if (!win) return false;

  const logoUrl = `${window.location.origin}/logo-mark.png`;

  const cardsHtml = await Promise.all(
    orders.map(async (o) => {
      const f = o.id.slice(0, 6).toUpperCase();
      const pt = puntoPorId(o.customer.punto ?? (o.customer.delivery === "recoger" ? "san-nicolas" : ""));
      const qrData = await generateQrDataUrl(buildLabelQrPayload(f), 200);
      const shortName = shortenRecipientName(o.customer.name) || "Cliente";
      const destTitle = pt
        ? `${pt.lugar.toUpperCase()}${pt.negocio ? ` · ${pt.negocio.toUpperCase()}` : ""}`
        : (o.customer.city || "ENTREGA").toUpperCase();

      return `
        <article class="label">
          <header class="hdr">
            <div class="brand">
              <img src="${esc(logoUrl)}" alt="Prismal Mesh" class="logo" />
              <div class="brand-name">PRISMAL MESH</div>
            </div>
            <div class="date">${esc(shortDate(o.created_at))}</div>
          </header>

          <section class="dest">
            <div class="kicker">DESTINO</div>
            <div class="dest-title">${esc(destTitle)}</div>
          </section>

          <section class="mid">
            <div class="qr-box">
              <img src="${qrData}" alt="QR #${esc(f)}" class="qr" />
            </div>
            <div class="info-box">
              <div class="kicker">FOLIO</div>
              <div class="folio">#${esc(f)}</div>
              <div class="kicker mt">ENTREGA A</div>
              <div class="client-name">${esc(shortName)}</div>
            </div>
          </section>
        </article>
      `;
    }),
  );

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
      max-width: 900px;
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
    .toolbar-title { font-size: 14px; font-weight: 600; }
    .toolbar-sub { font-size: 12px; color: #c5a059; }
    .toolbar-actions { display: flex; flex-wrap: wrap; gap: 8px; }
    .tbtn {
      border: 1px solid rgba(197,160,89,0.5);
      background: transparent;
      color: #f7f4ee;
      padding: 8px 14px;
      border-radius: 999px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .tbtn.active { background: #c5a059; color: #111; border-color: #c5a059; }
    .tbtn.primary { background: #f7f4ee; color: #111; border-color: #f7f4ee; }

    /* Hoja Carta: 6 etiquetas compactas por hoja (2x3) — máximo ahorro de papel y tinta */
    .sheet {
      max-width: 210mm;
      margin: 0 auto;
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 6mm;
      background: #fff;
      padding: 6mm;
    }
    body.thermal .sheet {
      max-width: 102mm;
      grid-template-columns: 1fr;
      gap: 4mm;
      padding: 2mm;
    }

    .label {
      border: 2px solid #111;
      background: #fff;
      display: flex;
      flex-direction: column;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    body.thermal .label {
      page-break-after: always;
    }

    .hdr {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 9px 11px;
      border-bottom: 2px solid #111;
    }
    .brand { display: flex; align-items: center; gap: 8px; }
    .logo {
      width: 32px;
      height: 32px;
      object-fit: contain;
      border: 1.5px solid #111;
      border-radius: 6px;
      padding: 2px;
      background: #111;
    }
    .brand-name { font-size: 15px; font-weight: 900; letter-spacing: 0.1em; }
    .date { font-size: 10px; font-weight: 800; border: 1.5px solid #111; padding: 3px 7px; white-space: nowrap; }

    .dest { padding: 9px 11px; border-bottom: 2px solid #111; }
    .kicker { font-size: 8.5px; font-weight: 800; letter-spacing: 0.1em; color: #555; text-transform: uppercase; }
    .mt { margin-top: 8px; }
    .dest-title { font-size: 18px; font-weight: 900; margin-top: 2px; line-height: 1.1; }

    .mid {
      display: grid;
      grid-template-columns: 108px 1fr;
    }
    .qr-box {
      padding: 10px;
      border-right: 1.5px solid #111;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .qr { width: 88px; height: 88px; image-rendering: pixelated; }

    .info-box {
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }
    .folio {
      font-family: "Courier New", ui-monospace, monospace;
      font-size: 32px;
      font-weight: 900;
      letter-spacing: 0.04em;
      line-height: 1.05;
      margin-top: 2px;
    }
    .client-name { font-size: 16px; font-weight: 800; margin-top: 2px; }

    body.thermal .logo { width: 40px; height: 40px; }
    body.thermal .dest-title { font-size: 22px; }
    body.thermal .qr { width: 112px; height: 112px; }
    body.thermal .mid { grid-template-columns: 132px 1fr; }
    body.thermal .folio { font-size: 40px; }
    body.thermal .client-name { font-size: 20px; }

    @media print {
      body { background: #fff; padding: 0; }
      .toolbar { display: none !important; }
      .sheet { padding: 0; max-width: none; gap: 4mm; }
      @page { margin: 8mm; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div>
      <div class="toolbar-title">Etiquetas Prismal Mesh (${orders.length})</div>
      <div class="toolbar-sub">Minimalista · Con logotipo · Privacidad total</div>
    </div>
    <div class="toolbar-actions">
      <button type="button" id="btn-carta" class="tbtn active" onclick="setMode('carta')">Hoja Carta (6 por hoja)</button>
      <button type="button" id="btn-thermal" class="tbtn" onclick="setMode('thermal')">Térmica 4×6"</button>
      <button type="button" class="tbtn primary" onclick="window.print()">🖨️ Imprimir / Guardar PDF</button>
    </div>
  </div>
  <main class="sheet">
    ${cardsHtml.join("\n")}
  </main>
  <script>
    function setMode(m) {
      document.body.classList.toggle('thermal', m === 'thermal');
      document.getElementById('btn-carta').classList.toggle('active', m === 'carta');
      document.getElementById('btn-thermal').classList.toggle('active', m === 'thermal');
    }
  </script>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}
