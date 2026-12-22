// Pruebas de la conversión % <-> descuentoAnual y de la fecha con zona (npm test)
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  descuentoAPorcentaje,
  esTarifaInicial,
  fechaHoraAIso,
  formatearFechaEnZona,
  porcentajeADescuento,
  textoRigeDesde,
  validarTarifa,
} from "./tarifas.ts";

test("porcentaje escrito -> descuentoAnual (0.1 = 10 %)", () => {
  assert.equal(porcentajeADescuento("10"), 0.1);
  assert.equal(porcentajeADescuento("0"), 0);
  assert.equal(porcentajeADescuento("12,5"), 0.125);
  assert.equal(porcentajeADescuento("12.34"), 0.1234);
  assert.equal(porcentajeADescuento(" 7,05 "), 0.0705);
  assert.equal(porcentajeADescuento("50"), 0.5);
});

test("el descuento nunca pasa de 4 decimales (el backend los rechaza)", () => {
  for (const texto of ["1,01", "33,33", "12,34", "0,01", "99,99"]) {
    const d = porcentajeADescuento(texto);
    assert.ok(Math.abs(d * 10000 - Math.round(d * 10000)) < 1e-6, `${texto} -> ${d}`);
    assert.ok(String(d).replace(/^0\./, "").length <= 4, `${texto} -> ${d}`);
  }
});

test("porcentajes inválidos -> null", () => {
  for (const texto of ["", "abc", "12,345", "-5", "10%", "1.000", "1e2"]) {
    assert.equal(porcentajeADescuento(texto), null, texto);
  }
});

test("descuentoAnual -> porcentaje para mostrar", () => {
  assert.equal(descuentoAPorcentaje(0.1), "10");
  assert.equal(descuentoAPorcentaje(0), "0");
  assert.equal(descuentoAPorcentaje(0.125), "12,5");
  assert.equal(descuentoAPorcentaje(0.1234), "12,34");
  assert.equal(descuentoAPorcentaje(0.0705), "7,05");
});

test("ida y vuelta % <-> descuentoAnual", () => {
  for (const texto of ["10", "12,5", "12,34", "0", "50", "7,05"]) {
    assert.equal(descuentoAPorcentaje(porcentajeADescuento(texto)), texto);
  }
});

test("fecha y hora en la zona del backend -> ISO con zona", () => {
  assert.equal(fechaHoraAIso("2027-01-01", "00:00", "America/Bogota"), "2027-01-01T00:00:00-05:00");
  assert.equal(fechaHoraAIso("2027-03-15", "8:30", "America/Bogota"), "2027-03-15T08:30:00-05:00");
  assert.equal(fechaHoraAIso("2027-07-01", "12:00", "Europe/Madrid"), "2027-07-01T12:00:00+02:00");
  assert.equal(fechaHoraAIso("2027-02-30", "10:00", "America/Bogota"), null);
  assert.equal(fechaHoraAIso("2027-01-01", "24:00", "America/Bogota"), null);
  assert.equal(fechaHoraAIso("01/01/2027", "10:00", "America/Bogota"), null);
});

test("fechas del backend se muestran en su zona", () => {
  assert.equal(formatearFechaEnZona("2027-01-01T00:00:00-05:00", "America/Bogota"), "1 ene 2027 · 00:00");
  assert.equal(formatearFechaEnZona("2027-01-01T05:00:00Z", "America/Bogota"), "1 ene 2027 · 00:00");
  assert.equal(formatearFechaEnZona(null, "America/Bogota"), "—");
});

test("la tarifa inicial (2000-01-01T00:00:00Z) rige desde el inicio", () => {
  // Así la envía el backend: en la zona de la plataforma
  assert.equal(textoRigeDesde("1999-12-31T19:00:00-05:00", "America/Bogota"), "Desde el inicio");
  assert.equal(textoRigeDesde("2000-01-01T00:00:00Z", "America/Bogota"), "Desde el inicio");
  assert.equal(esTarifaInicial("2000-01-01T00:00:00.000Z"), true);
});

test("las demás tarifas siguen mostrando su fecha", () => {
  // Igual que antes: la fecha formateada en la zona (con espacios que no parten la línea)
  for (const v of ["2027-01-01T00:00:00-05:00", "2026-11-01T00:00:00-05:00"]) {
    assert.equal(textoRigeDesde(v, "America/Bogota"), formatearFechaEnZona(v, "America/Bogota"));
  }
  assert.equal(textoRigeDesde("2027-01-01T00:00:00-05:00", "America/Bogota").replace(/ /g, " "), "1 ene 2027 · 00:00");
  // Un minuto después del inicio ya no es la inicial
  assert.equal(textoRigeDesde("1999-12-31T19:01:00-05:00", "America/Bogota").replace(/ /g, " "), "31 dic 1999 · 19:01");
  // Medianoche del 1 de enero de 2000 en Bogotá es otro instante (05:00 UTC)
  assert.equal(esTarifaInicial("2000-01-01T00:00:00-05:00"), false);
  assert.equal(esTarifaInicial(""), false);
  assert.equal(esTarifaInicial(null), false);
  assert.equal(esTarifaInicial("no es fecha"), false);
});

const base = {
  primer: "35.000",
  adicional: "15.000",
  descuento: "10",
  cargoMinimo: "10.000",
  maximo: "10",
  desde: "ahora",
  fecha: "",
  hora: "",
  motivo: "  PRUEBA ajuste  ",
};

test("validarTarifa arma lo que espera el backend", () => {
  const { errores, datos } = validarTarifa(base, "America/Bogota");
  assert.deepEqual(errores, {});
  assert.deepEqual(datos, {
    precioPrimerProfesional: 35000,
    precioProfesionalAdicional: 15000,
    descuentoAnual: 0.1,
    cargoMinimo: 10000,
    maxProfesionales: 10,
    motivo: "PRUEBA ajuste",
  });
  // "Ahora" fijo y anterior a la fecha programada: la prueba no depende del reloj real
  const programada = validarTarifa(
    { ...base, desde: "fecha", fecha: "2027-01-01", hora: "06:00" },
    "America/Bogota",
    new Date("2026-12-04T15:00:00Z"),
  );
  assert.equal(programada.datos.vigenteDesde, "2027-01-01T06:00:00-05:00");
});

test("validarTarifa: vacíos y cargo mínimo mayor que el adicional", () => {
  const vacio = validarTarifa(
    { primer: "", adicional: "", descuento: "", cargoMinimo: "", maximo: "", desde: "fecha", fecha: "", hora: "", motivo: " " },
    "America/Bogota",
  );
  assert.equal(vacio.datos, null);
  assert.deepEqual(Object.keys(vacio.errores).sort(), ["adicional", "cargoMinimo", "descuento", "fecha", "hora", "maximo", "motivo", "primer"]);
  const cargo = validarTarifa({ ...base, cargoMinimo: "20.000" }, "America/Bogota");
  assert.equal(cargo.datos, null);
  assert.match(cargo.errores.cargoMinimo, /no puede ser mayor/);
});
