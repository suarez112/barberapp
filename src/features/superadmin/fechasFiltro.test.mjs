// Pruebas de las fechas que se eligen en Superadmin (npm test)
import assert from "node:assert/strict";
import { test } from "node:test";
import { HORAS_DEL_DIA, hoyEnZona, opcionesDeMes, sumarDiasAFecha } from "./fechasFiltro.ts";
import { validarTarifa } from "./tarifas.ts";

const AHORA = new Date("2026-12-04T15:00:00Z"); // 10:00 en Bogotá

test("hoy se lee en la zona, no en la del navegador", () => {
  // 02:00 UTC del 5 aún es 4 en Bogotá
  assert.equal(hoyEnZona("America/Bogota", new Date("2026-12-05T02:00:00Z")), "2026-12-04");
  assert.equal(hoyEnZona("Zona/Mala", AHORA), "2026-12-04");
});

test("sumarDiasAFecha cruza meses y años", () => {
  assert.equal(sumarDiasAFecha("2026-12-04", 30), "2027-01-03");
  assert.equal(sumarDiasAFecha("2027-01-31", 1), "2027-02-01");
});

test("horas del día cada 15 minutos", () => {
  assert.equal(HORAS_DEL_DIA.length, 96);
  assert.equal(HORAS_DEL_DIA[0], "00:00");
  assert.equal(HORAS_DEL_DIA[1], "00:15");
  assert.equal(HORAS_DEL_DIA[95], "23:45");
});

test("meses del filtro: todos primero, luego del actual hacia atrás, en AAAA-MM", () => {
  const o = opcionesDeMes("America/Bogota", 14, AHORA);
  assert.deepEqual(o[0], { valor: "", etiqueta: "Todos los meses" });
  assert.deepEqual(o[1], { valor: "2026-12", etiqueta: "Diciembre 2026" });
  assert.deepEqual(o[2], { valor: "2026-11", etiqueta: "Noviembre 2026" });
  assert.deepEqual(o[12], { valor: "2026-01", etiqueta: "Enero 2026" });
  assert.deepEqual(o[13], { valor: "2025-12", etiqueta: "Diciembre 2025" });
  assert.equal(o.length, 15);
});

const base = {
  primer: "35.000",
  adicional: "20.000",
  descuento: "10",
  cargoMinimo: "10.000",
  maximo: "10",
  desde: "fecha",
  fecha: "",
  hora: "",
  motivo: "Ajuste",
};

test("Desde con fecha: pide elegir fecha y hora", () => {
  const { errores, datos } = validarTarifa(base, "America/Bogota", AHORA);
  assert.equal(datos, null);
  assert.equal(errores.fecha, "Elige la fecha en el calendario.");
  assert.equal(errores.hora, "Elige la hora.");
});

test("Desde no puede ser pasado", () => {
  const pasado = validarTarifa({ ...base, fecha: "2026-12-04", hora: "09:45" }, "America/Bogota", AHORA);
  assert.equal(pasado.datos, null);
  assert.match(pasado.errores.fecha, /ya pasaron/);
  const ayer = validarTarifa({ ...base, fecha: "2026-12-03", hora: "23:00" }, "America/Bogota", AHORA);
  assert.equal(ayer.datos, null);
});

test("Desde futuro: ISO con la zona de la pantalla", () => {
  const ok = validarTarifa({ ...base, fecha: "2026-12-04", hora: "10:15" }, "America/Bogota", AHORA);
  assert.equal(ok.datos?.vigenteDesde, "2026-12-04T10:15:00-05:00");
  const otra = validarTarifa({ ...base, fecha: "2027-01-01", hora: "00:00" }, "America/Bogota", AHORA);
  assert.equal(otra.datos?.vigenteDesde, "2027-01-01T00:00:00-05:00");
});

test("Desde ahora no pide fecha", () => {
  const { datos } = validarTarifa({ ...base, desde: "ahora" }, "America/Bogota", AHORA);
  assert.equal(datos?.vigenteDesde, undefined);
});
