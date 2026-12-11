// Máscara de teléfono de Venezuela mientras se escribe
import assert from "node:assert/strict";
import { test } from "node:test";
import { mascaraVenezuela } from "./mascaraVenezuela.ts";

test("con el 0 inicial queda 0414 123 4567", () => {
  assert.equal(mascaraVenezuela("04141234567"), "0414 123 4567");
});

test("sin el 0 inicial queda 414 123 4567", () => {
  assert.equal(mascaraVenezuela("4141234567"), "414 123 4567");
});

test("se agrupa mientras se escribe", () => {
  assert.equal(mascaraVenezuela("0414"), "0414");
  assert.equal(mascaraVenezuela("04141"), "0414 1");
  assert.equal(mascaraVenezuela("0414123"), "0414 123");
  assert.equal(mascaraVenezuela("0414123456"), "0414 123 456");
});

test("pasado el largo de un móvil devuelve null (lo formatea libphonenumber)", () => {
  assert.equal(mascaraVenezuela("041412345678"), null);
  assert.equal(mascaraVenezuela("41412345678"), null);
});
