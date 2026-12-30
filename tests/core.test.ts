import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { normalizar, normalizeMxPhone, isValidMxPhone } from "../src/lib/text";
import { FREE_SHIPPING_FROM, MAX_QTY, SHIPPING_FEE } from "../src/lib/products";
import { PUNTOS, costoPunto } from "../src/lib/puntos";
import { parseDescripcion } from "../src/lib/descripcion";
import { sanitizeCart } from "../src/components/CartProvider";

test("normalizeMxPhone accepts 10-digit, formatted, +52 and 521 numbers", () => {
  assert.equal(normalizeMxPhone("2221234567"), "2221234567");
  assert.equal(normalizeMxPhone("+52 222 123 4567"), "2221234567");
  assert.equal(normalizeMxPhone("52-222-123-4567"), "2221234567");
  assert.equal(normalizeMxPhone("+52 1 222 123 4567"), "2221234567");
  assert.equal(isValidMxPhone("+52 (222) 123-4567"), true);
  assert.equal(isValidMxPhone("12345"), false);
  assert.equal(isValidMxPhone("22212345678"), false);
});

test("normalizar strips Spanish accents and lowercases", () => {
  assert.equal(normalizar("Audífonos Bluetooth Ñoño"), "audifonos bluetooth nono");
  assert.equal(normalizar("SÉRUM facial"), "serum facial");
});

test("costoPunto matches free pickup and threshold rules", () => {
  const sanNicolas = PUNTOS.find((p) => p.id === "san-nicolas");
  const tepeaca = PUNTOS.find((p) => p.id === "tepeaca");
  assert.ok(sanNicolas && tepeaca);
  assert.equal(costoPunto(sanNicolas, 50), 0);
  assert.equal(costoPunto(tepeaca, 0), 0);
  assert.equal(costoPunto(tepeaca, FREE_SHIPPING_FROM - 1), SHIPPING_FEE);
  assert.equal(costoPunto(tepeaca, FREE_SHIPPING_FROM), 0);
});

test("sanitizeCart drops invalid values and caps at MAX_QTY", () => {
  assert.deepEqual(
    sanitizeCart({
      "tec-cargador": 2,
      "tec-audifonos": 99,
      "bad-zero": 0,
      "bad-neg": -3,
      "bad-float": 1.5,
      "bad-str": "3",
    }),
    {
      "tec-cargador": 2,
      "tec-audifonos": MAX_QTY,
    },
  );
});

test("parseDescripcion extracts promo, intro and bullet points", () => {
  const parsed = parseDescripcion("Precio especial de lanzamiento. Carga rápida para celular. • Cable USB-C • Manual");
  assert.equal(parsed.promo, "Precio especial de lanzamiento.");
  assert.equal(parsed.intro, "Carga rápida para celular.");
  assert.deepEqual(parsed.puntos, ["Cable USB-C", "Manual"]);
});

test("create-checkout PUNTOS and shipping constants stay in sync with frontend", () => {
  const fnPath = path.join(process.cwd(), "supabase/functions/create-checkout/index.ts");
  const src = fs.readFileSync(fnPath, "utf8");

  assert.match(src, new RegExp(`const SHIPPING_FEE = ${SHIPPING_FEE};`));
  assert.match(src, new RegExp(`const FREE_SHIPPING_FROM = ${FREE_SHIPPING_FROM};`));
  assert.match(src, new RegExp(`const MAX_QTY = ${MAX_QTY};`));

  for (const p of PUNTOS) {
    const pattern = new RegExp(
      `\\{\\s*id:\\s*"${p.id}",\\s*activo:\\s*${p.activo},\\s*cobra:\\s*${p.cobra}\\s*\\}`,
    );
    assert.match(
      src,
      pattern,
      `El punto "${p.id}" en src/lib/puntos.ts no coincide con supabase/functions/create-checkout/index.ts`,
    );
  }
});
