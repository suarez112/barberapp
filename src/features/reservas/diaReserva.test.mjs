// Día inicial de la reserva: sigue la zona del negocio y respeta lo que la persona elige
import assert from "node:assert/strict";
import { test } from "node:test";
import { hoyEn } from "../../utils/zonaHoraria.ts";
import { fechaDeReserva } from "./diaReserva.ts";

const instante = Date.parse("2026-12-01T04:30:00Z"); // 00:30 en Caracas, 23:30 del día anterior en Bogotá

test("Caracas a las 00:30 ya reserva desde el día nuevo; Bogotá todavía no", () => {
  assert.equal(fechaDeReserva(null, hoyEn("America/Caracas", instante)), "2026-12-01");
  assert.equal(fechaDeReserva(null, hoyEn("America/Bogota", instante)), "2026-11-30");
});

test("sin zona se usa Bogotá y al llegar la zona del negocio el día se recalcula", () => {
  assert.equal(fechaDeReserva(null, hoyEn(undefined, instante)), "2026-11-30");
  assert.equal(fechaDeReserva(null, hoyEn("America/Caracas", instante)), "2026-12-01");
});

test("a las 00:59 sigue en el día nuevo; a las 23:59 anterior, no", () => {
  assert.equal(fechaDeReserva(null, hoyEn("America/Caracas", Date.parse("2026-12-01T04:59:59Z"))), "2026-12-01");
  assert.equal(fechaDeReserva(null, hoyEn("America/Caracas", Date.parse("2026-12-01T03:59:59Z"))), "2026-11-30");
});

test("un día elegido por la persona no cambia aunque cambie el hoy", () => {
  assert.equal(fechaDeReserva("2026-12-05", "2026-12-01"), "2026-12-05");
});
