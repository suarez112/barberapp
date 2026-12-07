// Pruebas de la regla de horas de reserva (copia de calcularHoras y bloqueoSigueLasHoras del backend)
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  bloqueoSigueLasHoras,
  calcularHoras,
  enMalla,
  filasDeBloqueos,
  tramoAlTocar,
} from "./horasReserva.ts";

const m = (hhmm) => {
  const [h, mi] = hhmm.split(":").map(Number);
  return h * 60 + mi;
};
const hh = (min) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
const primeras = (apertura, intervalo, cuantas = 4) =>
  calcularHoras({
    apertura: m(apertura),
    cierre: m("18:00"),
    ocupados: [],
    duracion: intervalo,
    intervalo,
    servicioMasCorto: intervalo,
  })
    .slice(0, cuantas)
    .map((h) => hh(h.inicio));

test("la malla cuenta desde la apertura del día, no desde la medianoche (40 y 50 min)", () => {
  assert.deepEqual(primeras("09:00", 40), ["09:00", "09:40", "10:20", "11:00"]);
  assert.deepEqual(primeras("09:30", 40), ["09:30", "10:10", "10:50", "11:30"]);
  assert.deepEqual(primeras("08:15", 40), ["08:15", "08:55", "09:35", "10:15"]);
  assert.deepEqual(primeras("09:00", 50), ["09:00", "09:50", "10:40", "11:30"]);
  assert.deepEqual(primeras("09:30", 50), ["09:30", "10:20", "11:10", "12:00"]);
  assert.deepEqual(primeras("08:15", 50), ["08:15", "09:05", "09:55", "10:45"]);
});

test("con una apertura múltiplo del intervalo da las horas de siempre (8:00 y 30 min)", () => {
  assert.deepEqual(primeras("08:00", 30), ["08:00", "08:30", "09:00", "09:30"]);
});

test("después de una cita se ofrece la hora pegada a su fin y sigue la malla de la apertura", () => {
  const horas = calcularHoras({
    apertura: m("09:00"),
    cierre: m("12:00"),
    ocupados: [{ inicio: m("09:00"), fin: m("09:30") }],
    duracion: 40,
    intervalo: 40,
    servicioMasCorto: 30,
  }).map((h) => `${hh(h.inicio)}${h.pegada ? "*" : ""}`);
  // 9:30 pegada al fin de la cita; 9:40 y 11:00 dejarían huecos de 10 y 20 min (menores que 30): no se ofrecen
  assert.deepEqual(horas, ["09:30*", "10:20", "11:20*"]);
});

test("enMalla: apertura + k × intervalo", () => {
  assert.equal(enMalla(m("10:20"), m("09:00"), 40), true);
  assert.equal(enMalla(m("10:00"), m("09:00"), 40), false);
  assert.equal(enMalla(m("08:55"), m("08:15"), 40), true);
  assert.equal(enMalla(m("08:00"), m("08:15"), 40), false);
});

test("bloqueo: sigue la malla de la apertura o queda pegado a una cita o al cierre", () => {
  const dia = { apertura: m("09:00"), cierre: m("18:00"), intervalo: 40, ocupados: [] };
  assert.equal(bloqueoSigueLasHoras(dia, m("09:40"), m("10:20")), true);
  // La regla vieja (desde la medianoche) daba 9:20 y 10:00: ya no valen
  assert.equal(bloqueoSigueLasHoras(dia, m("09:20"), m("10:00")), false);
  assert.equal(bloqueoSigueLasHoras(dia, m("17:40"), m("18:00")), true);
  const conCita = { ...dia, ocupados: [{ inicio: m("10:20"), fin: m("10:50") }] };
  assert.equal(bloqueoSigueLasHoras(conCita, m("10:50"), m("11:00")), true);
  assert.equal(bloqueoSigueLasHoras(conCita, m("09:40"), m("10:20")), true);
});

test("filas de Bloqueos: con 40 min y apertura 9:00 ya no salen 9:20 ni 10:00", () => {
  const filas = filasDeBloqueos([{ inicio: m("09:00"), fin: m("11:30") }], 40).map(
    (f) => `${hh(f.inicio)}-${hh(f.fin)}`,
  );
  assert.deepEqual(filas, ["09:00-09:40", "09:40-10:20", "10:20-11:00", "11:00-11:30"]);
});

test("filas de Bloqueos: días con aperturas distintas (9:00 y 9:30, 50 min) juntan los cortes de ambos", () => {
  const filas = filasDeBloqueos(
    [
      { inicio: m("09:00"), fin: m("11:00") },
      { inicio: m("09:30"), fin: m("11:00") },
    ],
    50,
  ).map((f) => hh(f.inicio));
  assert.deepEqual(filas, ["09:00", "09:30", "09:50", "10:20", "10:40"]);
});

test("tocar una casilla bloquea la casilla de la malla de ESE día", () => {
  const dia = { inicio: m("09:30"), fin: m("11:00") };
  // La fila 09:50 (de otro día que abre a las 9:00) cae en la casilla 09:30-10:20 de este día
  assert.deepEqual(tramoAlTocar(dia, 50, m("09:50"), []), { inicio: m("09:30"), fin: m("10:20") });
  // La última casilla llega hasta el cierre
  assert.deepEqual(tramoAlTocar(dia, 50, m("10:40"), []), { inicio: m("10:20"), fin: m("11:00") });
  assert.equal(tramoAlTocar(dia, 50, m("09:00"), []), null);
});

test("tocar una casilla con una cita a medias bloquea lo libre pegado a la cita (8:15 y 40 min)", () => {
  const dia = { inicio: m("08:15"), fin: m("12:00") };
  const cita = [{ inicio: m("08:55"), fin: m("09:15") }];
  assert.deepEqual(tramoAlTocar(dia, 40, m("08:55"), cita), { inicio: m("09:15"), fin: m("09:35") });
  // Cita en medio de la casilla: quedan dos pedazos, no se bloquea
  assert.equal(tramoAlTocar(dia, 40, m("08:55"), [{ inicio: m("09:05"), fin: m("09:15") }]), null);
  // Cita que cubre toda la casilla
  assert.equal(tramoAlTocar(dia, 40, m("08:55"), [{ inicio: m("08:55"), fin: m("09:35") }]), null);
});
