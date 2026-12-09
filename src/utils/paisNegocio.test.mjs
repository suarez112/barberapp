// País del negocio: el campo `pais` manda; la zona horaria solo es respaldo
import assert from "node:assert/strict";
import { test } from "node:test";
import { paisDeNegocio } from "./paisNegocio.ts";

test("pais CO con zona de Caracas sigue siendo Colombia", () => {
  assert.equal(paisDeNegocio({ pais: "CO", zonaHoraria: "America/Caracas" }), "CO");
});

test("pais VE es Venezuela, incluso con zona de Bogotá", () => {
  assert.equal(paisDeNegocio({ pais: "VE", zonaHoraria: "America/Bogota" }), "VE");
  assert.equal(paisDeNegocio({ pais: "VE" }), "VE");
});

test("sin pais se deduce de la zona; sin nada, Colombia", () => {
  assert.equal(paisDeNegocio({ zonaHoraria: "America/Caracas" }), "VE");
  assert.equal(paisDeNegocio({ pais: null, zonaHoraria: "America/Bogota" }), "CO");
  assert.equal(paisDeNegocio({ pais: "", zonaHoraria: "America/Caracas" }), "VE");
  assert.equal(paisDeNegocio(null), "CO");
});
