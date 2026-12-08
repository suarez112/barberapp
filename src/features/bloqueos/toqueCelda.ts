// Qué hace un toque en una casilla de la tabla de Bloqueos. Módulo puro (sin React ni red) para probarlo
// con node --test: quien llama calcula las casillas con tramoAlTocar y pasa las consultas de la tabla.
import type { Tramo } from "../../utils/horasReserva";

export type ModoBloqueo = "fecha" | "semanal";
type Rango = { ini: number; fin: number };

export type ToqueCelda<B> =
  | { accion: "nada" }
  | { accion: "liberar"; bloqueo: B; soloEstaCasilla: boolean }
  | { accion: "otroModo"; modo: ModoBloqueo }
  | { accion: "cita" }
  | { accion: "pasado" }
  | { accion: "crear"; inicio: number; fin: number };

type Entrada<B> = {
  // Fila tocada, con el fin recortado al cierre del día
  fila: Rango;
  modo: ModoBloqueo;
  // ¿El día tiene horario? (abierto ese día de la semana)
  abierto: boolean;
  // Casilla de las horas de reserva que contiene la fila (tramoAlTocar sin citas)
  casilla: Tramo | null;
  // Lo que se bloquearía: la casilla menos las citas del día (tramoAlTocar con citas)
  libre: Tramo | null;
  // "Solo ese día" en una fecha que ya pasó
  pasado: boolean;
  guardandoEn: (ini: number, fin: number) => boolean;
  buscarBloqueo: (modo: ModoBloqueo, ini: number, fin: number) => B | undefined;
  tramoDe: (b: B) => Rango;
  hayCita: (ini: number, fin: number) => boolean;
};

const NADA = { accion: "nada" } as const;

export function decidirToqueCelda<B>(e: Entrada<B>): ToqueCelda<B> {
  const { fila, modo, casilla, libre } = e;
  if (!e.abierto) {
    // Día cerrado: no se bloquea nada nuevo, pero un bloqueo que quedó (p. ej. de antes de cerrarlo) se libera
    if (e.guardandoEn(fila.ini, fila.fin)) return NADA;
    const existente = e.buscarBloqueo(modo, fila.ini, fila.fin);
    if (!existente) return NADA;
    const t = e.tramoDe(existente);
    return { accion: "liberar", bloqueo: existente, soloEstaCasilla: t.ini >= fila.ini && t.fin <= fila.fin };
  }
  // Intervalo que de verdad se bloquearía: filas distintas pueden dar el mismo tramo libre, así que las
  // comprobaciones van sobre él (sin tramo, sobre la fila: p. ej. un bloqueo fuera de la malla)
  const efectivo = libre ? { ini: libre.inicio, fin: libre.fin } : fila;
  if (e.guardandoEn(efectivo.ini, efectivo.fin)) return NADA; // espera la respuesta del servidor
  const otro: ModoBloqueo = modo === "fecha" ? "semanal" : "fecha";
  const existente = e.buscarBloqueo(modo, efectivo.ini, efectivo.fin);
  if (existente) {
    const t = e.tramoDe(existente);
    return {
      accion: "liberar",
      bloqueo: existente,
      soloEstaCasilla: !!casilla && t.ini >= casilla.inicio && t.fin <= casilla.fin,
    };
  }
  if (e.buscarBloqueo(otro, efectivo.ini, efectivo.fin)) return { accion: "otroModo", modo: otro };
  if (!casilla || !libre || (modo === "semanal" && e.hayCita(casilla.inicio, casilla.fin)))
    return { accion: "cita" };
  if (e.pasado) return { accion: "pasado" };
  return { accion: "crear", inicio: libre.inicio, fin: libre.fin };
}
