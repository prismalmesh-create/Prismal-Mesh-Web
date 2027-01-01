import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { normalizar, normalizeMxPhone, isValidMxPhone } from "../src/lib/text";
import { FREE_SHIPPING_FROM, MAX_QTY, SHIPPING_FEE, discountPercent } from "../src/lib/products";
import { PUNTOS, costoPunto } from "../src/lib/puntos";
import { parseDescripcion } from "../src/lib/descripcion";
import { sanitizeCart } from "../src/components/CartProvider";
import { sanitizeSavedOrders } from "../src/lib/myOrders";
import { sanitizeSavedCustomer } from "../src/lib/customerProfile";
import { pushRecentId, sanitizeIdList, toggleId } from "../src/lib/savedLists";
import { supportHref } from "../src/lib/site";
import { buildCustomerQrPayload, buildLabelQrPayload, maskPhoneLast4, parsePickupCode, shortenRecipientName } from "../src/lib/qr";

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

test("sanitizeSavedOrders normalizes folios, deduplicates and drops invalid entries", () => {
  const cleaned = sanitizeSavedOrders([
    { folio: "#a1b2c3", phone: "2221234567", createdAt: "2026-12-30T00:00:00.000Z", total: 299, punto: "tepeaca" },
    { folio: "A1B2C3", phone: "2221234567", createdAt: "2026-12-30T01:00:00.000Z", total: 299 },
    { folio: "not-hex", phone: "2221234567" },
    { folio: "DEF456", phone: "" },
    null,
    { folio: "def456", phone: "2229998888", createdAt: "2026-12-30T02:00:00.000Z", total: Number.NaN },
  ]);
  assert.equal(cleaned.length, 2);
  assert.equal(cleaned[0].folio, "A1B2C3");
  assert.equal(cleaned[0].total, 299);
  assert.equal(cleaned[1].folio, "DEF456");
  assert.equal(cleaned[1].total, undefined);
});

test("0009_order_tracking.sql defines secure consultar_pedido RPC", () => {
  const sqlPath = path.join(process.cwd(), "supabase/migrations/0009_order_tracking.sql");
  const sql = fs.readFileSync(sqlPath, "utf8");
  assert.match(sql, /create or replace function public\.consultar_pedido\(p_folio text, p_phone text\)/i);
  assert.match(sql, /security definer/i);
  assert.match(sql, /grant execute on function public\.consultar_pedido\(text, text\) to anon, authenticated, service_role/i);
});

test("sanitizeSavedCustomer validates fields and drops inactive pickup points", () => {
  const valid = sanitizeSavedCustomer(
    { name: "  Ana Pérez ", email: " ANA@MAIL.COM ", phone: "2221234567", punto: "tepeaca" },
    ["san-nicolas", "tepeaca"],
  );
  assert.deepEqual(valid, {
    name: "Ana Pérez",
    email: "ana@mail.com",
    phone: "2221234567",
    punto: "tepeaca",
  });

  const droppedPunto = sanitizeSavedCustomer(
    { name: "Ana", email: "", phone: "2221234567", punto: "punto-inactivo" },
    ["san-nicolas"],
  );
  assert.equal(droppedPunto?.punto, "");
  assert.equal(sanitizeSavedCustomer({}, ["san-nicolas"]), null);
  assert.equal(sanitizeSavedCustomer("bad", ["san-nicolas"]), null);
});

test("discountPercent computes real % OFF and ignores tiny or invalid comparisons", () => {
  assert.equal(discountPercent(199, 299), 33);
  assert.equal(discountPercent(100, 200), 50);
  assert.equal(discountPercent(98, 100), 0); // < 5% no se muestra
  assert.equal(discountPercent(200, 200), 0);
  assert.equal(discountPercent(200, 150), 0);
  assert.equal(discountPercent(200, null), 0);
});

test("0010_offers_and_coupons.sql defines validar_cupon and coupon tracking", () => {
  const sqlPath = path.join(process.cwd(), "supabase/migrations/0010_offers_and_coupons.sql");
  const sql = fs.readFileSync(sqlPath, "utf8");
  assert.match(sql, /create table if not exists public\.coupons/i);
  assert.match(sql, /create or replace function public\.validar_cupon/i);
  assert.match(sql, /grant execute on function public\.validar_cupon\(text, numeric, numeric\) to anon, authenticated, service_role/i);
  assert.match(sql, /p_order_id uuid,\s*p_payment_id text,\s*p_mp_status text,\s*p_new_status text/i);
});

test("savedLists helpers sanitize, toggle favorites, and order recently viewed", () => {
  assert.deepEqual(sanitizeIdList([" a ", "b", "a", "", 123, "c"], 2), ["a", "b"]);
  assert.deepEqual(toggleId(["a", "b"], "c", 3), ["c", "a", "b"]);
  assert.deepEqual(toggleId(["a", "b"], "a", 3), ["b"]);
  assert.deepEqual(pushRecentId(["a", "b", "c"], "b", 3), ["b", "a", "c"]);
  assert.deepEqual(pushRecentId(["a", "b", "c"], "d", 3), ["d", "a", "b"]);
});

test("supportHref builds valid mailto or WhatsApp link", () => {
  const res = supportHref("Hola pedido #A1B2C3", "Pedido #A1B2C3");
  assert.ok(res.href.startsWith("mailto:") || res.href.startsWith("https://wa.me/52"));
  assert.match(res.href, /A1B2C3/);
});

test("QR pickup helpers separate bag label (no PIN) from customer pass (with PIN)", () => {
  assert.equal(buildLabelQrPayload("#a7f3c2"), "PM:A7F3C2");
  assert.equal(buildCustomerQrPayload("#a7f3c2", "4829"), "PM:A7F3C2:4829");
  assert.deepEqual(parsePickupCode("PM:a7f3c2:4829"), { folio: "A7F3C2", pin: "4829" });
  assert.deepEqual(parsePickupCode("PM:a7f3c2"), { folio: "A7F3C2", pin: "" });
  assert.deepEqual(parsePickupCode("#a7f3c2"), { folio: "A7F3C2", pin: "" });
  assert.equal(parsePickupCode("invalid"), null);
  assert.equal(shortenRecipientName("María Fernanda López Ramírez"), "María F.");
  assert.equal(shortenRecipientName("Ana"), "Ana");
  assert.equal(maskPhoneLast4("222-345-6789"), "***-6789");
  assert.equal(maskPhoneLast4("12"), "");
});

test("0011_pickup_points_and_labels.sql requires 4-digit PIN and adds en_punto", () => {
  const sqlPath = path.join(process.cwd(), "supabase/migrations/0011_pickup_points_and_labels.sql");
  const sql = fs.readFileSync(sqlPath, "utf8");
  assert.match(sql, /en_punto/);
  assert.match(sql, /add column if not exists delivery_pin text/i);
  assert.match(sql, /create or replace function public\.entregar_en_punto\(p_code text, p_pin text default ''\)/i);
  assert.match(sql, /if v_pin <> v_o\.delivery_pin then/i);
});
