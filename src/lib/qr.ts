// Utilidades compartidas para códigos QR de entrega, PIN de 4 dígitos y privacidad en etiquetas.

export function buildCustomerQrPayload(folio: string, pin: string): string {
  const f = folio.replace(/^#/, "").trim().toUpperCase().slice(0, 6);
  const p = pin.replace(/\D/g, "").slice(0, 4);
  return p.length === 4 ? `PM:${f}:${p}` : `PM:${f}`;
}

export function buildLabelQrPayload(folio: string): string {
  const f = folio.replace(/^#/, "").trim().toUpperCase().slice(0, 6);
  return `PM:${f}`;
}

export function parsePickupCode(raw: string): { folio: string; pin: string } | null {
  const clean = raw.trim();
  const qr = /^pm:([0-9a-f]{6,36})(?::(\d{4}))?$/i.exec(clean);
  if (qr) {
    return { folio: qr[1].slice(0, 6).toUpperCase(), pin: qr[2] ?? "" };
  }
  const plain = /^#?([0-9a-f]{6,36})$/i.exec(clean);
  if (plain) {
    return { folio: plain[1].slice(0, 6).toUpperCase(), pin: "" };
  }
  return null;
}

export function shortenRecipientName(fullName: string | undefined | null): string {
  const parts = String(fullName ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "";
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[1].charAt(0).toUpperCase()}.`;
}

export function maskPhoneLast4(phone: string | undefined | null): string {
  const digits = String(phone ?? "").replace(/\D/g, "");
  if (digits.length < 4) return "";
  return `***-${digits.slice(-4)}`;
}

export async function generateQrDataUrl(text: string, width = 220): Promise<string> {
  const QRCode = await import("qrcode");
  return QRCode.toDataURL(text, {
    width,
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#111111", light: "#ffffff" },
  });
}
