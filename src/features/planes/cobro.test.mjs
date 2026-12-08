// Pruebas del aviso de cargo al sumar un profesional (npm test)
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  insumosCobro,
  maximoProfesionales,
  SIN_MONTO,
  sinCotizacion,
  textoCargoNuevo,
  textoDescuentoAnual,
} from "./cobro.ts";

test("descuento anual para mostrar: sin decimales de más, y nada si es 0 o falta", () => {
  assert.equal(textoDescuentoAnual(0.1), "10 %");
  assert.equal(textoDescuentoAnual(0.125), "12,5 %");
  assert.equal(textoDescuentoAnual(0.1234), "12,34 %");
  assert.equal(textoDescuentoAnual(0), null);
  assert.equal(textoDescuentoAnual(null), null);
  assert.equal(textoDescuentoAnual(undefined), null);
});

const proximo = {
  cargoHoy: 12500,
  nuevoValorPeriodo: 65000,
  periodo: "mensual",
  diasRestantes: 20,
  diasPeriodo: 30,
  cargoMinimo: 10000,
};

test("proximoProfesional null o sin respuesta: texto sin monto", () => {
  for (const p of [null, undefined]) {
    const texto = textoCargoNuevo(p);
    assert.equal(texto, SIN_MONTO);
    assert.doesNotMatch(texto, /\$|\d/);
  }
});

test("con cargo hoy: monto, días, mínimo y nuevo valor que manda el backend", () => {
  assert.equal(
    textoCargoNuevo(proximo),
    "Se te cobrará $12.500 ahora (valor proporcional a los 20 días que faltan de tu periodo; el mínimo es $10.000).\n" +
      "Desde tu próxima renovación pagarás $65.000 al mes.",
  );
});

test("sin cargo hoy y periodo anual", () => {
  assert.equal(
    textoCargoNuevo({ ...proximo, cargoHoy: null, periodo: "anual", nuevoValorPeriodo: 702000 }),
    "Ahora no se te cobra nada por este profesional.\nDesde tu próxima renovación pagarás $702.000 al año.",
  );
});

test("días restantes desconocidos o uno solo", () => {
  assert.match(textoCargoNuevo({ ...proximo, diasRestantes: null }), /proporcional a los días que faltan de/);
  assert.match(textoCargoNuevo({ ...proximo, diasRestantes: 1 }), /proporcional al día que falta de/);
});

test("máximo de profesionales: /planes; si falla, la suscripción; si no, null", () => {
  assert.equal(maximoProfesionales({ maximoProfesionales: 12 }, { profesionalesCobrados: 3, cupoDisponible: 1 }), 12);
  assert.equal(maximoProfesionales(null, { profesionalesCobrados: 3, cupoDisponible: 7 }), 10);
  assert.equal(maximoProfesionales(null, null), null);
});

test("la cotización del próximo profesional se vuelve a pedir si cambian los días, el periodo o lo pagado", () => {
  const s = {
    planEquipo: { id: "equipo" },
    profesionalesCobrados: 2,
    diasRestantes: 10,
    plan: "mensual",
    profesionalesPagados: 2,
  };
  const clave = insumosCobro(s);
  assert.equal(insumosCobro({ ...s }), clave, "con los mismos datos no se vuelve a pedir");
  assert.notEqual(insumosCobro({ ...s, diasRestantes: 9 }), clave);
  assert.notEqual(insumosCobro({ ...s, plan: "anual" }), clave);
  assert.notEqual(insumosCobro({ ...s, profesionalesPagados: 3 }), clave);
  assert.notEqual(insumosCobro({ ...s, profesionalesCobrados: 3 }), clave);
  assert.notEqual(insumosCobro(null), clave);
});

test("si no se pudo volver a pedir, el aviso no usa la cotización anterior", () => {
  const datos = {
    funciones: [{ id: "roles", incluida: true }],
    proximoProfesional: {
      cargoHoy: 5000,
      nuevoValorPeriodo: 50000,
      periodo: "mensual",
      diasRestantes: 10,
      diasPeriodo: 30,
      cargoMinimo: 1000,
    },
  };
  const tras = sinCotizacion(datos);
  assert.deepEqual(tras.funciones, datos.funciones, "las funciones del plan se conservan");
  assert.equal(textoCargoNuevo(tras.proximoProfesional), SIN_MONTO);
  assert.equal(sinCotizacion(null), null);
});
