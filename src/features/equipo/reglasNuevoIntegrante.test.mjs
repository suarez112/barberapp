// Pruebas de las reglas de rol y comisión de "Nuevo integrante" (npm test)
import assert from "node:assert/strict";
import { test } from "node:test";
import { reglasNuevoIntegrante, rolYComisionNuevo } from "./reglasNuevoIntegrante.ts";

const NADA = { roles: true, comisiones: true };
const r = (nivelId, cobrados, atiende) => reglasNuevoIntegrante({ nivelId, cobrados }, atiende, NADA);

test("emprendedor con 0 cobrados: nada de rol admin ni comisión, atienda o no", () => {
  for (const atiende of [true, false]) {
    assert.deepEqual(r("emprendedor", 0, atiende), { nivelResultante: false, puedeAdmin: false, puedeComision: false });
  }
});

test("emprendedor con 1 cobrado: atiende sí habilita rol y comisión; atiende no, no", () => {
  assert.deepEqual(r("emprendedor", 1, true), { nivelResultante: true, puedeAdmin: true, puedeComision: true });
  assert.deepEqual(r("emprendedor", 1, false), { nivelResultante: false, puedeAdmin: false, puedeComision: false });
});

test("emprendedor con 2 cobrados: atiende sí habilita; atiende no, no (el nivel actual no cambia)", () => {
  assert.deepEqual(r("emprendedor", 2, true), { nivelResultante: true, puedeAdmin: true, puedeComision: true });
  assert.equal(r("emprendedor", 2, false).puedeAdmin, false);
  assert.equal(r("emprendedor", 2, false).puedeComision, false);
});

test("administrador que atiende exige nivel resultante Equipo; el que no atiende, nivel actual Equipo o Pro", () => {
  assert.equal(r("emprendedor", 1, true).puedeAdmin, true);
  assert.equal(r("emprendedor", 0, true).puedeAdmin, false);
  assert.equal(r("emprendedor", 5, false).puedeAdmin, false);
  assert.equal(r("equipo", 3, false).puedeAdmin, true);
  assert.equal(r("pro", 8, false).puedeAdmin, true);
});

test("niveles equipo y pro: todo habilitado con o sin atender y aunque haya 0 cobrados", () => {
  for (const nivel of ["equipo", "pro"]) {
    for (const atiende of [true, false]) {
      assert.deepEqual(r(nivel, 0, atiende), { nivelResultante: true, puedeAdmin: true, puedeComision: true });
    }
  }
});

test("sin datos de /funciones se usa lo que ya decía el plan", () => {
  assert.deepEqual(reglasNuevoIntegrante(null, true, { roles: false, comisiones: false }), {
    nivelResultante: false,
    puedeAdmin: false,
    puedeComision: false,
  });
  assert.equal(reglasNuevoIntegrante({ nivelId: undefined, cobrados: 1 }, true, NADA).puedeAdmin, true);
});

const cuerpo = (nivel, cobrados, atiende, rol = "admin") =>
  rolYComisionNuevo(r(nivel, cobrados, atiende), { rol, atiendeClientes: atiende, porcentaje: 50 });

test("no se envía porcentajeGanancia (ni con 50) cuando no corresponde", () => {
  assert.equal("porcentajeGanancia" in cuerpo("emprendedor", 0, true), false);
  assert.equal("porcentajeGanancia" in cuerpo("emprendedor", 1, false), false);
  assert.equal("porcentajeGanancia" in cuerpo("emprendedor", 1, true), true);
  assert.equal(cuerpo("equipo", 0, false).porcentajeGanancia, 50);
});

test("rol admin solo si se cumple la regla; si no, empleado; atiendeClientes siempre explícito", () => {
  assert.deepEqual(cuerpo("emprendedor", 1, true), { rol: "admin", atiendeClientes: true, porcentajeGanancia: 50 });
  assert.deepEqual(cuerpo("emprendedor", 0, true), { rol: "empleado", atiendeClientes: true });
  assert.deepEqual(cuerpo("emprendedor", 3, false), { rol: "empleado", atiendeClientes: false });
  assert.deepEqual(cuerpo("pro", 3, false), { rol: "admin", atiendeClientes: false, porcentajeGanancia: 50 });
  assert.equal(cuerpo("equipo", 3, true, "empleado").rol, "empleado");
});
