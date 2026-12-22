// Lógica del formulario "Bloquear horas" con varios días. Módulo puro (sin React ni red) para probarlo
// con node --test. Las horas van en minutos desde la medianoche.

export type Horario = { ini: number; fin: number };

// Un día que se puede elegir: una fecha o un día de la semana, con su horario de atención
export type DiaElegible = { clave: string; diaSemana: number; horario: Horario };

export type Atajo = "todos" | "lunAVie";

// Días que elige un atajo, en el orden de la lista ("Lun a Vie": de lunes a viernes)
export const clavesDeAtajo = (dias: DiaElegible[], atajo: Atajo) =>
  dias.filter((d) => atajo === "todos" || (d.diaSemana >= 1 && d.diaSemana <= 5)).map((d) => d.clave);

// Marca o desmarca un día; la selección queda en el orden de la lista
export const alternarDia = (dias: DiaElegible[], elegidos: string[], clave: string) => {
  const siguiente = elegidos.includes(clave) ? elegidos.filter((c) => c !== clave) : [...elegidos, clave];
  return dias.map((d) => d.clave).filter((c) => siguiente.includes(c));
};

// Horas que caben en el horario de TODOS los días elegidos: la apertura más tardía y el cierre más
// temprano. distintos: si los horarios no son iguales (se avisa). null si no hay días elegidos.
export const rangoComun = (horarios: Horario[]) => {
  if (!horarios.length) return null;
  const ini = Math.max(...horarios.map((h) => h.ini));
  const fin = Math.min(...horarios.map((h) => h.fin));
  const distintos = horarios.some((h) => h.ini !== horarios[0].ini || h.fin !== horarios[0].fin);
  return { ini, fin, distintos, valido: fin > ini };
};

export type ErroresHoras = { dias?: string; desde?: string; hasta?: string };

// Lo que falta o está mal antes de enviar. vacío = se puede enviar
export const validarHoras = (
  rango: ReturnType<typeof rangoComun>,
  desde: number | null,
  hasta: number | null,
  textoHora: (m: number) => string,
): ErroresHoras => {
  const e: ErroresHoras = {};
  if (!rango) e.dias = "Elige al menos un día.";
  else if (!rango.valido) e.dias = "Los días elegidos no tienen horas en común. Quita alguno.";
  if (desde === null) e.desde = "Elige desde qué hora.";
  if (hasta === null) e.hasta = "Elige hasta qué hora.";
  else if (desde !== null && hasta <= desde) e.hasta = "«Hasta» debe ser después de «Desde».";
  if (rango?.valido && desde !== null && hasta !== null && !e.hasta && (desde < rango.ini || hasta > rango.fin))
    e.hasta = `Debe estar dentro del horario: de ${textoHora(rango.ini)} a ${textoHora(rango.fin)}.`;
  return e;
};

export type ResultadoDia =
  | { clave: string; etiqueta: string; ok: true }
  | { clave: string; etiqueta: string; ok: false; mensaje: string };

// Resumen para mostrar: qué días se bloquearon y cuáles no, con el mensaje del servidor
export const resumirResultados = (resultados: ResultadoDia[]) => {
  const bloqueados = resultados.filter((r) => r.ok).map((r) => r.etiqueta);
  const fallidos = resultados.flatMap((r) => (r.ok ? [] : [{ etiqueta: r.etiqueta, mensaje: r.mensaje }]));
  return { bloqueados, fallidos, todoBien: fallidos.length === 0 };
};

// Opciones de un bloqueo de "Bloquear horas" (apagadas por defecto):
// - ofertaDesdeFin: se ofrece la hora justo cuando termina el bloqueo, aunque no siga la malla
// - permiteCruce: una cita puede empezar antes del bloqueo y terminar dentro de él
export type OpcionesBloqueo = { ofertaDesdeFin: boolean; permiteCruce: boolean };

export const OPCIONES_APAGADAS: OpcionesBloqueo = { ofertaDesdeFin: false, permiteCruce: false };

// Lo que se envía por cada día elegido (una llamada por día), en el orden de la lista. Las opciones
// van siempre, con los mismos valores en cada día.
export const datosPorDia = <D extends DiaElegible>(
  e: {
    barberoId: string;
    modo: "fecha" | "semanal";
    dias: D[];
    claves: string[];
    horaInicio: string;
    horaFin: string;
  },
  opciones: OpcionesBloqueo,
) =>
  e.dias
    .filter((d) => e.claves.includes(d.clave))
    .map((d) => ({
      dia: d,
      datos: {
        barberoId: e.barberoId,
        ...(e.modo === "fecha" ? { fecha: d.clave } : { diaSemana: d.diaSemana }),
        horaInicio: e.horaInicio,
        horaFin: e.horaFin,
        ofertaDesdeFin: opciones.ofertaDesdeFin,
        permiteCruce: opciones.permiteCruce,
      },
    }));

// Marca corta para la lista de bloqueos: qué opciones tiene encendidas ("" si ninguna)
export const marcaOpciones = (b: { ofertaDesdeFin?: boolean; permiteCruce?: boolean }) =>
  [b.ofertaDesdeFin ? "hora exacta al terminar" : "", b.permiteCruce ? "permite cruce" : ""]
    .filter(Boolean)
    .join(", ");
