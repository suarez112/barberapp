// "Hoy" en la zona del negocio: Caracas (UTC-4) y Bogotá (UTC-5), sin horario de verano
import assert from "node:assert/strict";
import { test } from "node:test";
import { fechaEn, hoyEn, ZONA_PLATAFORMA } from "./zonaHoraria.ts";

const ms = (iso) => Date.parse(iso);

test("Caracas entre las 8 p. m. y medianoche sigue en el mismo día (en UTC ya es el siguiente)", () => {
  // 20:00, 22:15 y 23:59 del 9 de diciembre en Caracas = 00:00, 02:15 y 03:59 UTC del 10
  for (const iso of ["2026-12-10T00:00:00Z", "2026-12-10T02:15:00Z", "2026-12-10T03:59:59Z"]) {
    assert.equal(hoyEn("America/Caracas", ms(iso)), "2026-12-09", iso);
  }
});

test("Caracas pasa al día siguiente a su medianoche, una hora antes que Bogotá", () => {
  // 00:30 del 10 en Caracas = 23:30 del 9 en Bogotá (restar 5 horas fijas daba el 9 en Caracas)
  const instante = ms("2026-12-10T04:30:00Z");
  assert.equal(hoyEn("America/Caracas", instante), "2026-12-10");
  assert.equal(hoyEn("America/Bogota", instante), "2026-12-09");
  // 23:59 del 9 en Caracas todavía es el 9
  assert.equal(hoyEn("America/Caracas", ms("2026-12-10T03:59:59Z")), "2026-12-09");
});

test("Bogotá: el día cambia a las 00:00 de Bogotá (05:00 UTC)", () => {
  assert.equal(hoyEn("America/Bogota", ms("2026-12-10T04:59:59Z")), "2026-12-09");
  assert.equal(hoyEn("America/Bogota", ms("2026-12-10T05:00:00Z")), "2026-12-10");
  // 8 p. m. en Bogotá = 01:00 UTC del día siguiente
  assert.equal(hoyEn("America/Bogota", ms("2026-12-10T01:00:00Z")), "2026-12-09");
});

test("sin zona, vacía o inválida se usa Bogotá (la plataforma)", () => {
  const instante = ms("2026-12-10T04:30:00Z");
  assert.equal(ZONA_PLATAFORMA, "America/Bogota");
  for (const zona of [undefined, null, "", "  ", "Zona/Inventada"]) {
    assert.equal(hoyEn(zona, instante), "2026-12-09", String(zona));
  }
});

test("fechaEn convierte un instante y cambia de mes y de año", () => {
  assert.equal(fechaEn(ms("2026-10-20T03:00:00Z"), "America/Bogota"), "2026-10-19");
  assert.equal(fechaEn(ms("2027-01-01T03:30:00Z"), "America/Caracas"), "2026-12-31");
  assert.equal(fechaEn(ms("2027-01-01T04:00:00Z"), "America/Caracas"), "2027-01-01");
});

test("repetir la misma zona da lo mismo y las zonas no se mezclan (formateador reutilizado)", () => {
  const casos = [
    ["2026-12-10T04:30:00Z", "America/Caracas", "2026-12-10"],
    ["2026-12-10T04:30:00Z", "America/Bogota", "2026-12-09"],
    ["2027-01-01T03:30:00Z", "America/Caracas", "2026-12-31"],
    ["2027-01-01T04:00:00Z", "America/Caracas", "2027-01-01"],
    ["2026-12-10T04:30:00Z", "Zona/Inventada", "2026-12-09"],
    ["2026-12-10T04:30:00Z", "  ", "2026-12-09"],
    ["2026-12-10T05:00:00Z", "America/Bogota", "2026-12-10"],
  ];
  // Dos vueltas intercalando zonas: el formateador guardado no fija la fecha ni la zona
  for (let vuelta = 0; vuelta < 2; vuelta++) {
    for (const [iso, zona, esperado] of casos) {
      assert.equal(fechaEn(ms(iso), zona), esperado, `${vuelta} ${zona} ${iso}`);
    }
  }
});
