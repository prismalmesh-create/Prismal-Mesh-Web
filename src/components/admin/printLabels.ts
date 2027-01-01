"use client";

// Generador de etiquetas imprimibles estilo Mercado Libre (ahorradoras de tinta, con logotipo obligatorio,
// sin precios, sin lista de productos expuesta, solo últimos 4 dígitos de teléfono y SIN PIN secreto).

import { puntoPorId } from "@/lib/puntos";
import { buildLabelQrPayload, generateQrDataUrl, maskPhoneLast4 } from "@/lib/qr";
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
  const win = window.open("", "_blank", "width=980,height=780");
  if (!win) return false;

  const logoUrl = `${window.location.origin}/logo-mark.png`;

  const cardsHtml = await Promise.all(
    orders.map(async (o) => {
      const f = o.id.slice(0, 6).toUpperCase();
      const pt = puntoPorId(o.customer.punto ?? (o.customer.delivery === "recoger" ? "san-nicolas" : ""));
      const qrData = await generateQrDataUrl(buildLabelQrPayload(f), 200);
      const totalPieces = o.items.reduce((sum, it) => sum + Math.max(0, Number(it.qty) || 0), 0);
      const maskedPhone = maskPhoneLast4(o.customer.phone);
      const destTitle = pt
        ? `${pt.lugar.toUpperCase()}${pt.negocio ? ` · ${pt.negocio.toUpperCase()}` : ""}`
        : (o.customer.city || "ENTREGA").toUpperCase();
      const destAddress = pt?.direccion || "Mostrador principal Prismal Mesh";
      const destHours = pt?.horario.length ? pt.horario.map((h) => `${h.dias}: ${h.horas}`).join(" · ") : "";

      return `
        <article class="label">
          <header class="hdr">
            <div class="brand">
              <img src="${esc(logoUrl)}" alt="Prismal Mesh" class="logo" />
              <div>
                <div class="brand-name">PRISMAL MESH</div>
                <div class="brand-sub">prismalmesh.com · Punto de recolección</div>
              </div>
            </div>
            <div class="date">${esc(shortDate(o.created_at))}</div>
          </header>

          <section class="dest">
            <div class="kicker">DESTINO DE RECOLECCIÓN</div>
            <div class="dest-title">${esc(destTitle)}</div>
            <div class="dest-addr">${esc(destAddress)}</div>
            ${destHours ? `<div class="dest-hours">${esc(destHours)}</div>` : ""}
          </section>

          <section class="mid">
            <div class="qr-box">
              <img src="${qrData}" alt="QR #${esc(f)}" class="qr" />
              <div class="qr-cap">SOLO CONSULTA<br/>REQUIERE PIN DEL CLIENTE</div>
            </div>
            <div class="folio-box">
              <div class="kicker">FOLIO DEL PEDIDO</div>
              <div class="folio">#${esc(f)}</div>
              <div class="stamp">✓ PAGADO EN LÍNEA<br/><span>NO COBRAR EN MOSTRADOR</span></div>
            </div>
          </section>

          <section class="recipient">
            <div class="kicker">ENTREGAR A (VALIDAR QR O PIN DE 4 DÍGITOS):</div>
            <div class="client-name">${esc(o.customer.name || "Cliente")}</div>
            <div class="meta-row">
              ${maskedPhone ? `<span>Tel. ${esc(maskedPhone)}</span>` : ""}
              <span><strong>CONTENIDO: ${totalPieces} ${totalPieces === 1 ? "PIEZA" : "PIEZAS"}</strong></span>
              <span>Resguardo máx.: 7 días</span>
            </div>
          </section>

          <footer class="foot">
            <strong>MOSTRADOR:</strong> Pide al cliente su QR o PIN de 4 dígitos (en prismalmesh.com/pedidos/) y confirma en <strong>prismalmesh.com/punto/</strong>.
          </footer>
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

    /* Modo Carta: 4 etiquetas por hoja (2x2), ahorrador de papel y tinta */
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
      min-height: 146mm;
      page-break-after: always;
    }

    .hdr {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 10px;
      border-bottom: 2px solid #111;
    }
    .brand { display: flex; align-items: center; gap: 8px; }
    .logo {
      width: 34px;
      height: 34px;
      object-fit: contain;
      border: 1.5px solid #111;
      border-radius: 6px;
      padding: 2px;
      background: #111;
    }
    .brand-name { font-size: 15px; font-weight: 900; letter-spacing: 0.1em; line-height: 1.05; }
    .brand-sub { font-size: 9px; color: #444; margin-top: 2px; }
    .date { font-size: 10px; font-weight: 800; border: 1.5px solid #111; padding: 3px 6px; white-space: nowrap; }

    .dest { padding: 8px 10px; border-bottom: 2px solid #111; }
    .kicker { font-size: 8.5px; font-weight: 800; letter-spacing: 0.08em; color: #444; text-transform: uppercase; }
    .dest-title { font-size: 18px; font-weight: 900; margin-top: 2px; line-height: 1.1; }
    .dest-addr { font-size: 10.5px; margin-top: 3px; color: #111; }
    .dest-hours { font-size: 9.5px; margin-top: 2px; font-weight: 700; color: #333; }

    .mid {
      display: grid;
      grid-template-columns: 102px 1fr;
      border-bottom: 2px solid #111;
    }
    .qr-box {
      padding: 8px;
      border-right: 1.5px solid #111;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
    }
    .qr { width: 84px; height: 84px; image-rendering: pixelated; }
    .qr-cap { font-size: 7.5px; font-weight: 800; line-height: 1.15; margin-top: 3px; color: #222; }

    .folio-box {
      padding: 8px 10px;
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
      margin: 2px 0 6px;
    }
    .stamp {
      border: 2px dashed #111;
      padding: 5px 7px;
      font-size: 10.5px;
      font-weight: 900;
      line-height: 1.25;
      text-align: center;
    }
    .stamp span { font-size: 9px; font-weight: 800; }

    .recipient { padding: 8px 10px; border-bottom: 1.5px solid #111; flex: 1; }
    .client-name { font-size: 15px; font-weight: 800; margin-top: 3px; }
    .meta-row {
      margin-top: 5px;
      display: flex;
      flex-wrap: wrap;
      gap: 6px 12px;
      font-size: 10px;
      color: #222;
    }

    .foot {
      padding: 6px 10px;
      font-size: 9px;
      line-height: 1.3;
      color: #222;
      background: #f7f7f7;
    }

    body.thermal .logo { width: 42px; height: 42px; }
    body.thermal .dest-title { font-size: 21px; }
    body.thermal .qr { width: 104px; height: 104px; }
    body.thermal .mid { grid-template-columns: 124px 1fr; }
    body.thermal .folio { font-size: 38px; }
    body.thermal .client-name { font-size: 17px; }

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
      <div class="toolbar-sub">Ahorrador de tinta · Con logotipo · Sin precios ni datos sensibles expuestos</div>
    </div>
    <div class="toolbar-actions">
      <button type="button" id="btn-carta" class="tbtn active" onclick="setMode('carta')">Hoja Carta (4 por hoja)</button>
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
