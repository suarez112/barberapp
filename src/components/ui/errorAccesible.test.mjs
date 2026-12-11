// Pruebas del vínculo entre el control y su mensaje de error (npm test)
import assert from "node:assert/strict";
import { test } from "node:test";
import { atributosError, idMensajeError } from "./errorAccesible.ts";

test("el id del error es estable para la misma base y válido para el DOM", () => {
  assert.equal(idMensajeError("_r_1_"), "_r_1_-error");
  assert.equal(idMensajeError("_r_1_"), idMensajeError("_r_1_"));
  assert.equal(idMensajeError(":r1:"), "r1-error");
  assert.equal(idMensajeError("«r2»"), "r2-error");
  assert.notEqual(idMensajeError("_r_1_"), idMensajeError("_r_2_"));
});

test("con error, el control apunta al mensaje", () => {
  assert.deepEqual(atributosError("x-error", "Elige un departamento"), {
    "aria-describedby": "x-error",
    "aria-errormessage": "x-error",
  });
});

test("sin error no hay vínculo", () => {
  assert.deepEqual(atributosError("x-error", null), {});
  assert.deepEqual(atributosError("x-error", undefined), {});
  assert.deepEqual(atributosError("x-error", ""), {});
});
