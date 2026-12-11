// Rango libre de la cartera: sigue la zona del negocio y no se congela con el respaldo
import assert from "node:assert/strict";
import { test } from "node:test";
import { hoyEn } from "../../utils/zonaHoraria.ts";
import { rangoLibre } from "./rangoLibre.ts";

const ms = (iso) => Date.parse(iso);

test("Caracas entre las 00:00 y las 00:59 ya está en el día nuevo, Bogotá todavía no", () => {
  // 00:30 del 1 de diciembre en Caracas = 23:30 del 30 de noviembre en Bogotá
  const instante = ms("2026-12-01T04:30:00Z");
  assert.deepEqual(rangoLibre(null, hoyEn("America/Caracas", instante)), {
    desde: "2026-12-01",
    hasta: "2026-12-01",
  });
  assert.deepEqual(rangoLibre(null, hoyEn("America/Bogota", instante)), {
    desde: "2026-11-01",
    hasta: "2026-11-30",
  });
});

test("Caracas a las 00:59 sigue en el día nuevo; a las 23:59 del día anterior, no", () => {
  assert.equal(rangoLibre(null, hoyEn("America/Caracas", ms("2026-12-01T04:59:59Z"))).hasta, "2026-12-01");
  assert.equal(rangoLibre(null, hoyEn("America/Caracas", ms("2026-12-01T03:59:59Z"))).hasta, "2026-11-30");
});

test("sin zona se usa Bogotá y, al llegar la zona del negocio, el rango se recalcula", () => {
  const instante = ms("2026-12-01T04:30:00Z");
  const antes = rangoLibre(null, hoyEn(undefined, instante));
  const despues = rangoLibre(null, hoyEn("America/Caracas", instante));
  assert.equal(antes.hasta, "2026-11-30");
  assert.equal(despues.hasta, "2026-12-01");
});

test("un rango elegido por la persona no cambia aunque cambie el hoy", () => {
  const elegido = { desde: "2026-10-05", hasta: "2026-10-20" };
  assert.deepEqual(rangoLibre(elegido, "2026-12-01"), elegido);
});
