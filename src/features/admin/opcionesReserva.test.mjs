// Pruebas de qué muestra y qué envía "Horarios de reserva" (npm test)
import assert from "node:assert/strict";
import { test } from "node:test";
import { cambiosReserva, hayCambios, opcionesElegidas } from "./opcionesReserva.ts";

const APAGADAS = { bloqueoOfertaDesdeFin: false, bloqueoPermiteCruce: false };

test("al cargar se ve lo guardado en el servidor", () => {
  assert.deepEqual(opcionesElegidas(APAGADAS, {}), APAGADAS);
  assert.deepEqual(
    opcionesElegidas({ bloqueoOfertaDesdeFin: true, bloqueoPermiteCruce: false }, {}),
    { bloqueoOfertaDesdeFin: true, bloqueoPermiteCruce: false },
  );
});

test("sin opciones (cargando, sin permiso o error) no hay interruptores", () => {
  assert.equal(opcionesElegidas(undefined, {}), null);
  assert.equal(opcionesElegidas(null, { bloqueoPermiteCruce: true }), null);
});

test("sin tocar nada no se envía nada", () => {
  const cambios = cambiosReserva(
    { intervaloMinutos: 30, opciones: APAGADAS },
    { intervaloMinutos: 30, opciones: opcionesElegidas(APAGADAS, {}) },
  );
  assert.deepEqual(cambios, {});
  assert.equal(hayCambios(cambios), false);
});

test("encender un interruptor envía solo ese campo", () => {
  const elegidas = opcionesElegidas(APAGADAS, { bloqueoOfertaDesdeFin: true });
  const cambios = cambiosReserva(
    { intervaloMinutos: 30, opciones: APAGADAS },
    { intervaloMinutos: 30, opciones: elegidas },
  );
  assert.deepEqual(cambios, { bloqueoOfertaDesdeFin: true });
  assert.equal(hayCambios(cambios), true);
});

test("apagar el cruce envía solo bloqueoPermiteCruce: false", () => {
  const guardadas = { bloqueoOfertaDesdeFin: true, bloqueoPermiteCruce: true };
  assert.deepEqual(
    cambiosReserva(
      { intervaloMinutos: 40, opciones: guardadas },
      { intervaloMinutos: 40, opciones: opcionesElegidas(guardadas, { bloqueoPermiteCruce: false }) },
    ),
    { bloqueoPermiteCruce: false },
  );
});

test("volver un interruptor a como estaba no envía nada", () => {
  const elegidas = opcionesElegidas(APAGADAS, { bloqueoPermiteCruce: false });
  assert.deepEqual(
    cambiosReserva({ intervaloMinutos: 30, opciones: APAGADAS }, { intervaloMinutos: 30, opciones: elegidas }),
    {},
  );
});

test("intervalo e interruptores juntos se envían en un solo cambio", () => {
  assert.deepEqual(
    cambiosReserva(
      { intervaloMinutos: 30, opciones: APAGADAS },
      {
        intervaloMinutos: 20,
        opciones: opcionesElegidas(APAGADAS, { bloqueoOfertaDesdeFin: true, bloqueoPermiteCruce: true }),
      },
    ),
    { intervaloMinutos: 20, bloqueoOfertaDesdeFin: true, bloqueoPermiteCruce: true },
  );
});

test("solo el intervalo sigue funcionando si las opciones no cargaron", () => {
  assert.deepEqual(
    cambiosReserva({ intervaloMinutos: 30, opciones: null }, { intervaloMinutos: 60, opciones: null }),
    { intervaloMinutos: 60 },
  );
});
