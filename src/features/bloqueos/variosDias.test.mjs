// Pruebas del formulario "Bloquear horas" con varios días (npm test)
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  alternarDia,
  clavesDeAtajo,
  datosPorDia,
  marcaOpciones,
  OPCIONES_APAGADAS,
  rangoComun,
  resumirResultados,
  validarHoras,
} from "./variosDias.ts";

const m = (hhmm) => {
  const [h, mm] = hhmm.split(":").map(Number);
  return h * 60 + mm;
};
const hora = (min) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;
const H = { ini: m("09:00"), fin: m("18:00") };

// Semana visible con el domingo cerrado (no se ofrece): de lunes (1) a sábado (6)
const DIAS = [1, 2, 3, 4, 5, 6].map((d) => ({ clave: `d${d}`, diaSemana: d, horario: H }));

test("elegir varios días: marca y desmarca, en el orden de la lista", () => {
  let elegidos = alternarDia(DIAS, [], "d3");
  elegidos = alternarDia(DIAS, elegidos, "d1");
  assert.deepEqual(elegidos, ["d1", "d3"]);
  assert.deepEqual(alternarDia(DIAS, elegidos, "d3"), ["d1"]);
});

test("atajos: Todos los días y Lun a Vie, solo con los días abiertos que se ofrecen", () => {
  assert.deepEqual(clavesDeAtajo(DIAS, "todos"), ["d1", "d2", "d3", "d4", "d5", "d6"]);
  assert.deepEqual(clavesDeAtajo(DIAS, "lunAVie"), ["d1", "d2", "d3", "d4", "d5"]);
  // Miércoles cerrado: no está en la lista, así que tampoco en el atajo
  const sinMiercoles = DIAS.filter((d) => d.diaSemana !== 3);
  assert.deepEqual(clavesDeAtajo(sinMiercoles, "lunAVie"), ["d1", "d2", "d4", "d5"]);
});

test("rango común: con horarios distintos usa la apertura más tardía y el cierre más temprano", () => {
  assert.deepEqual(rangoComun([H, H]), { ini: H.ini, fin: H.fin, distintos: false, valido: true });
  assert.deepEqual(rangoComun([H, { ini: m("10:00"), fin: m("14:00") }]), {
    ini: m("10:00"),
    fin: m("14:00"),
    distintos: true,
    valido: true,
  });
  // Sin horas en común: no se deja enviar
  const sinComun = rangoComun([{ ini: m("08:00"), fin: m("12:00") }, { ini: m("13:00"), fin: m("18:00") }]);
  assert.equal(sinComun.valido, false);
  assert.ok(validarHoras(sinComun, m("09:00"), m("10:00"), hora).dias);
  assert.equal(rangoComun([]), null);
});

test("validar: Hasta después de Desde y dentro del rango común", () => {
  const r = rangoComun([H, { ini: m("10:00"), fin: m("14:00") }]);
  assert.deepEqual(validarHoras(r, m("10:00"), m("11:00"), hora), {});
  assert.equal(validarHoras(r, m("11:00"), m("11:00"), hora).hasta, "«Hasta» debe ser después de «Desde».");
  assert.equal(validarHoras(r, m("13:00"), m("15:00"), hora).hasta, "Debe estar dentro del horario: de 10:00 a 14:00.");
  assert.equal(validarHoras(null, null, null, hora).dias, "Elige al menos un día.");
});

test("resumen de resultados parciales: qué se bloqueó y qué no, con el mensaje del servidor", () => {
  const resumen = resumirResultados([
    { clave: "d1", etiqueta: "lunes 14 dic", ok: true },
    { clave: "d2", etiqueta: "martes 15 dic", ok: false, mensaje: "Hay una cita en ese horario" },
    { clave: "d3", etiqueta: "miércoles 16 dic", ok: true },
  ]);
  assert.deepEqual(resumen, {
    bloqueados: ["lunes 14 dic", "miércoles 16 dic"],
    fallidos: [{ etiqueta: "martes 15 dic", mensaje: "Hay una cita en ese horario" }],
    todoBien: false,
  });
  assert.equal(resumirResultados([{ clave: "d1", etiqueta: "lunes", ok: true }]).todoBien, true);
});

const DIAS_OPCIONES = [
  { clave: "2026-12-14", diaSemana: 1, horario: H },
  { clave: "2026-12-15", diaSemana: 2, horario: H },
  { clave: "2026-12-16", diaSemana: 3, horario: H },
];
const base = (modo, claves) => ({ barberoId: "b1", modo, dias: DIAS_OPCIONES, claves, horaInicio: "13:00", horaFin: "14:05" });

test("las opciones apagadas se envían en false", () => {
  const [uno] = datosPorDia(base("fecha", ["2026-12-14"]), OPCIONES_APAGADAS);
  assert.deepEqual(uno.datos, {
    barberoId: "b1",
    fecha: "2026-12-14",
    horaInicio: "13:00",
    horaFin: "14:05",
    ofertaDesdeFin: false,
    permiteCruce: false,
  });
});

test("cada casilla envía solo su campo encendido", () => {
  const [a] = datosPorDia(base("fecha", ["2026-12-14"]), { ofertaDesdeFin: true, permiteCruce: false });
  assert.equal(a.datos.ofertaDesdeFin, true);
  assert.equal(a.datos.permiteCruce, false);
  const [b] = datosPorDia(base("fecha", ["2026-12-14"]), { ofertaDesdeFin: false, permiteCruce: true });
  assert.equal(b.datos.ofertaDesdeFin, false);
  assert.equal(b.datos.permiteCruce, true);
});

test("varios días: una llamada por día con los mismos valores de las opciones", () => {
  const opciones = { ofertaDesdeFin: true, permiteCruce: true };
  const lista = datosPorDia(base("fecha", ["2026-12-16", "2026-12-14"]), opciones);
  assert.deepEqual(lista.map((l) => l.datos.fecha), ["2026-12-14", "2026-12-16"]);
  for (const l of lista) {
    assert.equal(l.datos.ofertaDesdeFin, true);
    assert.equal(l.datos.permiteCruce, true);
    assert.equal(l.datos.horaInicio, "13:00");
    assert.equal(l.datos.horaFin, "14:05");
  }
});

test("cada semana: envía diaSemana (sin fecha) y las opciones en cada día", () => {
  const lista = datosPorDia(base("semanal", ["2026-12-14", "2026-12-15"]), { ofertaDesdeFin: false, permiteCruce: true });
  assert.deepEqual(
    lista.map((l) => l.datos),
    [1, 2].map((diaSemana) => ({
      barberoId: "b1",
      diaSemana,
      horaInicio: "13:00",
      horaFin: "14:05",
      ofertaDesdeFin: false,
      permiteCruce: true,
    })),
  );
});

test("marca de la lista según las opciones encendidas", () => {
  assert.equal(marcaOpciones({}), "");
  assert.equal(marcaOpciones({ ofertaDesdeFin: false, permiteCruce: false }), "");
  assert.equal(marcaOpciones({ ofertaDesdeFin: true }), "hora exacta al terminar");
  assert.equal(marcaOpciones({ permiteCruce: true }), "permite cruce");
  assert.equal(marcaOpciones({ ofertaDesdeFin: true, permiteCruce: true }), "hora exacta al terminar, permite cruce");
});
