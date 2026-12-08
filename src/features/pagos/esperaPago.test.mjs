// Pruebas de la espera de un pago abierto en otra pestaña (npm test)
import assert from "node:assert/strict";
import { test } from "node:test";
import { avisarRegreso, escucharRegreso } from "./canalPago.ts";
import { crearEsperaPago, intervaloPara, MAXIMO_ESPERA_MS } from "./esperaPago.ts";

// Reloj falso: avanzar(ms) dispara los temporizadores vencidos en orden y deja correr las promesas
const crearReloj = () => {
  let ahora = 0;
  let siguienteId = 1;
  let pendientes = [];
  const reloj = {
    ahora: () => ahora,
    programar: (fn, ms) => {
      const id = siguienteId++;
      pendientes.push({ id, cuando: ahora + ms, fn });
      return id;
    },
    cancelar: (id) => {
      pendientes = pendientes.filter((p) => p.id !== id);
    },
  };
  const vaciarPromesas = () => new Promise((r) => setImmediate(r));
  const avanzar = async (ms) => {
    const fin = ahora + ms;
    for (;;) {
      pendientes.sort((a, b) => a.cuando - b.cuando);
      const proximo = pendientes[0];
      if (!proximo || proximo.cuando > fin) break;
      pendientes.shift();
      ahora = proximo.cuando;
      proximo.fn();
      await vaciarPromesas();
    }
    ahora = fin;
    await vaciarPromesas();
  };
  return { reloj, avanzar, programados: () => pendientes.length };
};

// Backend falso: responde en orden lo que se le dé y luego "pendiente"
const backend = (respuestas = []) => {
  const llamadas = [];
  const consultar = async (signal) => {
    llamadas.push(signal);
    const r = respuestas.shift() ?? "pendiente";
    if (r instanceof Error) throw r;
    return r;
  };
  return { consultar, llamadas };
};

const iniciar = (opciones) => {
  const { reloj, avanzar, programados } = crearReloj();
  const estados = [];
  const espera = crearEsperaPago({ reloj, alCambiar: (e) => estados.push(e), ...opciones });
  return { espera, avanzar, programados, estados };
};

test("la consulta es escalonada: cada 4 s al principio, luego cada 15 s y después cada 45 s", () => {
  assert.equal(intervaloPara(0), 4000);
  assert.equal(intervaloPara(29_999), 4000);
  assert.equal(intervaloPara(30_000), 15_000);
  assert.equal(intervaloPara(119_999), 15_000);
  assert.equal(intervaloPara(120_000), 45_000);
});

test("consulta periódicamente mientras el pago sigue pendiente, sin pasarse del límite del backend", async () => {
  const b = backend();
  const { avanzar, estados } = iniciar({ consultar: b.consultar });
  await avanzar(3999);
  assert.equal(b.llamadas.length, 0, "la primera consulta espera el primer intervalo");
  await avanzar(1);
  assert.equal(b.llamadas.length, 1);
  await avanzar(4000);
  assert.equal(b.llamadas.length, 2);
  await avanzar(MAXIMO_ESPERA_MS);
  // El backend permite 30 consultas públicas cada 15 min por IP; la pestaña de regreso también consulta
  assert.ok(b.llamadas.length <= 25, `fueron ${b.llamadas.length} consultas`);
  assert.deepEqual(estados, ["agotado"]);
});

test("al aprobarse el pago avisa y deja de consultar", async () => {
  const b = backend(["pendiente", "aprobado"]);
  const { avanzar, estados, programados } = iniciar({ consultar: b.consultar });
  await avanzar(8000);
  assert.deepEqual(estados, ["aprobado"]);
  assert.equal(programados(), 0);
  await avanzar(60_000);
  assert.equal(b.llamadas.length, 2);
});

test("al rechazarse el pago avisa y deja de consultar", async () => {
  const b = backend(["rechazado"]);
  const { avanzar, estados, programados } = iniciar({ consultar: b.consultar });
  await avanzar(4000);
  assert.deepEqual(estados, ["rechazado"]);
  assert.equal(programados(), 0);
});

test("detener corta la consulta y descarta la respuesta que llegue tarde", async () => {
  let responder;
  const llamadas = [];
  const consultar = (signal) => {
    llamadas.push(signal);
    return new Promise((r) => {
      responder = r;
    });
  };
  const { espera, avanzar, estados, programados } = iniciar({ consultar });
  await avanzar(4000);
  assert.equal(llamadas.length, 1);
  espera.detener();
  assert.equal(llamadas[0].aborted, true, "la consulta en curso se cancela");
  responder("aprobado");
  await avanzar(60_000);
  assert.deepEqual(estados, []);
  assert.equal(programados(), 0);
  assert.equal(llamadas.length, 1);
});

test("detener antes de la primera consulta no consulta nunca", async () => {
  const b = backend();
  const { espera, avanzar, programados } = iniciar({ consultar: b.consultar });
  espera.detener();
  await avanzar(MAXIMO_ESPERA_MS);
  assert.equal(b.llamadas.length, 0);
  assert.equal(programados(), 0);
});

test("pasado el tiempo máximo queda agotado y solo se verifica a mano", async () => {
  const b = backend();
  const { espera, avanzar, estados, programados } = iniciar({ consultar: b.consultar, maximoMs: 20_000 });
  await avanzar(20_000);
  assert.deepEqual(estados, ["agotado"]);
  assert.equal(programados(), 0);
  const hechas = b.llamadas.length;
  espera.verificarAhora();
  await avanzar(0);
  assert.equal(b.llamadas.length, hechas + 1, "Ya pagué, verificar consulta una vez");
  await avanzar(60_000);
  assert.equal(b.llamadas.length, hechas + 1, "y no vuelve a consultar sola");
  assert.equal(espera.estado(), "agotado");
});

test("verificar ahora consulta de inmediato y no duplica la consulta en curso", async () => {
  const b = backend(["pendiente", "aprobado"]);
  const { espera, avanzar, estados } = iniciar({ consultar: b.consultar });
  espera.verificarAhora();
  espera.verificarAhora();
  await avanzar(0);
  assert.equal(b.llamadas.length, 1);
  espera.verificarAhora();
  await avanzar(0);
  assert.deepEqual(estados, ["aprobado"]);
});

test("un error de red no corta la espera; el límite del backend (429) la pausa", async () => {
  const limite = Object.assign(new Error("Demasiadas consultas"), { status: 429 });
  const b = backend([new Error("red"), limite, "aprobado"]);
  const { espera, avanzar, estados, programados } = iniciar({
    consultar: b.consultar,
    esLimite: (e) => e.status === 429,
  });
  await avanzar(4000);
  assert.deepEqual(estados, []);
  await avanzar(4000);
  assert.deepEqual(estados, ["pausada"]);
  assert.equal(programados(), 0, "en pausa no consulta sola");
  espera.verificarAhora();
  await avanzar(0);
  assert.deepEqual(estados, ["pausada", "aprobado"]);
});

test("en pausa, verificar a mano con respuesta pendiente o error de red no reanuda la consulta automática", async () => {
  const limite = Object.assign(new Error("Demasiadas consultas"), { status: 429 });
  const b = backend([limite, "pendiente", new Error("red"), "rechazado"]);
  const { espera, avanzar, estados, programados } = iniciar({
    consultar: b.consultar,
    esLimite: (e) => e.status === 429,
  });
  await avanzar(4000);
  assert.deepEqual(estados, ["pausada"]);
  espera.verificarAhora();
  await avanzar(0);
  assert.equal(espera.estado(), "pausada", "pendiente deja la espera en pausa");
  assert.equal(programados(), 0, "y no programa otra consulta");
  espera.verificarAhora();
  await avanzar(0);
  assert.equal(espera.estado(), "pausada", "un error de red también la deja en pausa");
  await avanzar(MAXIMO_ESPERA_MS);
  assert.equal(b.llamadas.length, 3, "no consulta sola");
  espera.verificarAhora();
  await avanzar(0);
  assert.deepEqual(estados, ["pausada", "rechazado"]);
});

test("el aviso de regreso llega a la pestaña que espera esa referencia y ella responde", async () => {
  const recibidos = [];
  const dejar = escucharRegreso("AGD-1", (id) => recibidos.push(id));
  const otra = escucharRegreso("AGD-2", () => recibidos.push("otra"));
  try {
    assert.equal(await avisarRegreso("AGD-1", "tx-9", 500), true);
    assert.deepEqual(recibidos, ["tx-9"]);
  } finally {
    dejar();
    otra();
  }
});

test("sin pestaña que espere, el aviso de regreso responde false", async () => {
  assert.equal(await avisarRegreso("AGD-sin-nadie", null, 100), false);
});
