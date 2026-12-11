// Número de WhatsApp con el indicativo del negocio (+58 Venezuela, +57 Colombia)
import assert from "node:assert/strict";
import { test } from "node:test";
import { numeroParaWhatsApp } from "./numeroWhatsApp.ts";

test("10 dígitos sin indicativo usan el del negocio: 58 en Venezuela, 57 en Colombia", () => {
  assert.equal(numeroParaWhatsApp("4141234567", null, "58"), "584141234567");
  assert.equal(numeroParaWhatsApp("3001234567", null, "57"), "573001234567");
  assert.equal(numeroParaWhatsApp("4141234567", null, "+58"), "584141234567");
});

test("un teléfono E.164 conserva su propio indicativo aunque el negocio sea otro", () => {
  assert.equal(numeroParaWhatsApp("+584141234567", null, "57"), "584141234567");
  assert.equal(numeroParaWhatsApp("+573001234567", "57", "58"), "573001234567");
});

test("el indicativo guardado en la cita gana sobre el del negocio", () => {
  assert.equal(numeroParaWhatsApp("3001234567", "57", "58"), "573001234567");
});

test("sin número o con largo imposible devuelve null", () => {
  assert.equal(numeroParaWhatsApp("", "58", "58"), null);
  assert.equal(numeroParaWhatsApp(null, null, "58"), null);
  assert.equal(numeroParaWhatsApp("123", null, "58"), null);
});
