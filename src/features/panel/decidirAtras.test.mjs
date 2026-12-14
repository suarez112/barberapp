// Pruebas de qué hace el botón atrás dentro de un panel (npm test)
import assert from "node:assert/strict";
import { test } from "node:test";
import { decidirAtras } from "./decidirAtras.ts";

const estado = (cambios = {}) => ({
  ventanaAbierta: false,
  internoAbierto: false,
  enInicial: true,
  ...cambios,
});

test("con algo interno abierto, atrás lo cierra", () => {
  assert.equal(decidirAtras(estado({ internoAbierto: true, enInicial: false })), "cerrarInterno");
});

test("en otra sección o pestaña, atrás vuelve a la inicial", () => {
  assert.equal(decidirAtras(estado({ enInicial: false })), "irAInicial");
});

test("en la pantalla inicial, atrás pregunta si cerrar sesión", () => {
  assert.equal(decidirAtras(estado()), "preguntarSalir");
});

test("lo interno se cierra antes de cambiar de sección", () => {
  // Detalle abierto aunque la sección sea la inicial: primero se cierra el detalle
  assert.equal(decidirAtras(estado({ internoAbierto: true, enInicial: true })), "cerrarInterno");
});

test("con una ventana encima no hace nada (nunca dos diálogos)", () => {
  assert.equal(decidirAtras(estado({ ventanaAbierta: true })), "nada");
  assert.equal(decidirAtras(estado({ ventanaAbierta: true, enInicial: false })), "nada");
  assert.equal(decidirAtras(estado({ ventanaAbierta: true, internoAbierto: true })), "nada");
});
