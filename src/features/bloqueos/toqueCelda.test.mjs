// Pruebas de lo que hace un toque en una casilla de Bloqueos (npm test)
import assert from "node:assert/strict";
import { test } from "node:test";
import { tramoAlTocar } from "../../utils/horasReserva.ts";
import { decidirToqueCelda } from "./toqueCelda.ts";

// Día de 9:00 a 12:00 con intervalo de 40 min (casillas 9:00, 9:40, 10:20...). Otro día abre a las 9:20,
// así que la tabla muestra filas de 9:00 a 9:20 y de 9:20 a 9:40.
const DIA = { inicio: 540, fin: 720 };
const PASO = 40;
const CITA = { inicio: 560, fin: 580 }; // 9:20 a 9:40: lo libre de la casilla de 9:00 es 9:00 a 9:20

const solapa = (b, ini, fin) => ini < b.fin && b.ini < fin;

// Tabla falsa: bloqueos { tipo, ini, fin, guardando } del día tocado
const tocar = ({ fila, modo = "fecha", bloqueos = [], dia = DIA, citas = [CITA] }) =>
  decidirToqueCelda({
    fila,
    modo,
    abierto: !!dia,
    casilla: dia ? tramoAlTocar(dia, PASO, fila.ini, []) : null,
    libre: dia ? tramoAlTocar(dia, PASO, fila.ini, modo === "fecha" ? citas : []) : null,
    pasado: false,
    guardandoEn: (ini, fin) => bloqueos.some((b) => b.guardando && solapa(b, ini, fin)),
    buscarBloqueo: (tipo, ini, fin) =>
      bloqueos.find((b) => !b.guardando && b.tipo === tipo && solapa(b, ini, fin)),
    tramoDe: (b) => b,
    hayCita: (ini, fin) => citas.some((c) => ini < c.fin && c.inicio < fin),
  });

test("tocar la casilla libre crea el bloqueo del tramo libre", () => {
  assert.deepEqual(tocar({ fila: { ini: 540, fin: 560 } }), { accion: "crear", inicio: 540, fin: 560 });
});

test("otra fila que da el mismo tramo no lo crea dos veces mientras se guarda", () => {
  const bloqueos = [{ tipo: "fecha", ini: 540, fin: 560, guardando: true }];
  assert.deepEqual(tocar({ fila: { ini: 560, fin: 580 }, bloqueos }), { accion: "nada" });
});

test("otra fila que da el mismo tramo libera el bloqueo que ya existe en vez de crear otro", () => {
  const existente = { tipo: "fecha", ini: 540, fin: 560 };
  assert.deepEqual(tocar({ fila: { ini: 560, fin: 580 }, bloqueos: [existente] }), {
    accion: "liberar",
    bloqueo: existente,
    soloEstaCasilla: true,
  });
});

test("en un día cerrado, tocar un bloqueo que quedó lo libera", () => {
  const existente = { tipo: "semanal", ini: 540, fin: 560 };
  assert.deepEqual(tocar({ fila: { ini: 540, fin: 560 }, modo: "semanal", bloqueos: [existente], dia: null }), {
    accion: "liberar",
    bloqueo: existente,
    soloEstaCasilla: true,
  });
});

test("en un día cerrado no se crea un bloqueo nuevo ni se libera dos veces", () => {
  assert.deepEqual(tocar({ fila: { ini: 540, fin: 560 }, dia: null }), { accion: "nada" });
  const liberando = [{ tipo: "fecha", ini: 540, fin: 560, guardando: true }];
  assert.deepEqual(tocar({ fila: { ini: 540, fin: 560 }, bloqueos: liberando, dia: null }), { accion: "nada" });
});
