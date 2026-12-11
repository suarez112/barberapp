// Error de la lista de ubicaciones (npm test)
import assert from "node:assert/strict";
import { test } from "node:test";
import { errorVisible } from "./errorUbicaciones.ts";

const ERR = { pais: "VE", mensaje: "No se pudo cargar la lista." };

test("sin lista, el error de ese país se muestra", () => {
  assert.equal(errorVisible(true, false, ERR, "VE"), ERR.mensaje);
});

test("con la lista del país cargada, el error guardado se ignora", () => {
  assert.equal(errorVisible(true, true, ERR, "VE"), null);
});

test("el error de otro país o de un país sin lista oficial no se muestra", () => {
  assert.equal(errorVisible(true, false, ERR, "CO"), null);
  assert.equal(errorVisible(false, false, ERR, "VE"), null);
});
