// Horas de reserva: copia de la regla del backend (src/modules/citas/disponibilidad.ts: calcularHoras y
// bloqueoSigueLasHoras). Las horas que ve el cliente y las del panel las calcula el backend; esta copia
// solo sirve donde la app no puede preguntarle: el ejemplo de "Horarios de reserva" (con un intervalo
// que aún no se guarda) y las casillas de Bloqueos. Si la regla cambia en el backend, cambia aquí.
// Todo va en minutos desde la medianoche. Módulo puro (npm test).

// Un tramo de tiempo [inicio, fin) en minutos desde la medianoche
export type Tramo = { inicio: number; fin: number };

export type HoraCalculada = { inicio: number; pegada: boolean };

// ¿Cae en la malla del intervalo? La malla cuenta desde la APERTURA del día (apertura 9:00 y 40 min:
// 9:00, 9:40, 10:20…), no desde la medianoche
export const enMalla = (minuto: number, apertura: number, intervalo: number) =>
  minuto >= apertura && (minuto - apertura) % intervalo === 0;

// Lo libre del horario una vez quitadas las citas y los bloqueos
export const huecosLibres = (apertura: number, cierre: number, ocupados: Tramo[]): Tramo[] => {
  const huecos: Tramo[] = [];
  let desde = apertura;
  for (const t of [...ocupados].sort((a, b) => a.inicio - b.inicio)) {
    if (t.inicio > desde) huecos.push({ inicio: desde, fin: Math.min(t.inicio, cierre) });
    desde = Math.max(desde, t.fin);
    if (desde >= cierre) break;
  }
  if (desde < cierre) huecos.push({ inicio: desde, fin: cierre });
  return huecos.filter((h) => h.fin > h.inicio);
};

// Igual que calcularHoras del backend: en cada espacio libre, las horas "pegadas" (inicio del espacio y
// la que termina justo al final) y las de la malla desde la apertura, sin las que dejarían un hueco menor
// que el servicio más corto (salvo ocultarHuecosCortos = false, como en el panel).
export const calcularHoras = (e: {
  apertura: number;
  cierre: number;
  ocupados: Tramo[];
  duracion: number;
  intervalo: number;
  servicioMasCorto: number;
  ocultarHuecosCortos?: boolean;
}): HoraCalculada[] => {
  const horas = new Map<number, boolean>();
  const agregar = (inicio: number, pegada: boolean) =>
    horas.set(inicio, (horas.get(inicio) ?? false) || pegada);
  const ocultar = e.ocultarHuecosCortos ?? true;

  for (const { inicio: desde, fin: hasta } of huecosLibres(e.apertura, e.cierre, e.ocupados)) {
    const ultimo = hasta - e.duracion;
    if (ultimo < desde) continue;
    agregar(desde, true);
    agregar(ultimo, true);
    const primera = e.apertura + Math.ceil((desde - e.apertura) / e.intervalo) * e.intervalo;
    for (let inicio = primera; inicio <= ultimo; inicio += e.intervalo) {
      const antes = inicio - desde;
      const despues = ultimo - inicio;
      const sirveAntes = !ocultar || antes === 0 || antes >= e.servicioMasCorto;
      const sirveDespues = !ocultar || despues === 0 || despues >= e.servicioMasCorto;
      if (sirveAntes && sirveDespues) agregar(inicio, false);
    }
  }
  return [...horas]
    .sort(([a], [b]) => a - b)
    .map(([inicio, pegada]) => ({ inicio, pegada }));
};

// Igual que bloqueoSigueLasHoras del backend: un bloqueo de unas horas empieza en la malla o pegado al fin
// de una cita o bloqueo, y termina en la malla, en el cierre o pegado al inicio de una cita o bloqueo
export const bloqueoSigueLasHoras = (
  e: { apertura: number; cierre: number; intervalo: number; ocupados: Tramo[] },
  inicio: number,
  fin: number,
) => {
  const inicioValido = enMalla(inicio, e.apertura, e.intervalo) || e.ocupados.some((t) => t.fin === inicio);
  const finValido =
    enMalla(fin, e.apertura, e.intervalo) || fin === e.cierre || e.ocupados.some((t) => t.inicio === fin);
  return inicioValido && finValido;
};

// Filas de la tabla de Bloqueos: los cortes de la malla de cada día abierto (cada uno contado desde su
// apertura) y sus cierres. Si todos los días abren a la misma hora, es la malla de ese día.
export const filasDeBloqueos = (dias: Tramo[], intervalo: number): Tramo[] => {
  const cortes = new Set<number>();
  for (const d of dias) {
    for (let m = d.inicio; m < d.fin; m += intervalo) cortes.add(m);
    cortes.add(d.fin);
  }
  const orden = [...cortes].sort((a, b) => a - b);
  const filas: Tramo[] = [];
  for (let i = 0; i + 1 < orden.length; i++) {
    // Entre el cierre de un día y la apertura de otro no queda una fila vacía si ningún día la abre
    const fila = { inicio: orden[i], fin: orden[i + 1] };
    if (dias.some((d) => fila.inicio >= d.inicio && fila.inicio < d.fin)) filas.push(fila);
  }
  return filas;
};

// Lo que bloquea tocar una casilla [inicio, fin) un día con ese horario: la casilla de la malla de ESE
// día que la contiene (apertura + k × intervalo, hasta la siguiente o el cierre), menos lo que ocupan sus
// citas si queda un solo tramo libre pegado a ellas. null si la casilla está fuera del horario o no queda
// libre un tramo que el backend acepte.
export const tramoAlTocar = (
  dia: Tramo,
  intervalo: number,
  casilla: number,
  citas: Tramo[],
): Tramo | null => {
  if (casilla < dia.inicio || casilla >= dia.fin) return null;
  const inicio = dia.inicio + Math.floor((casilla - dia.inicio) / intervalo) * intervalo;
  const base = { inicio, fin: Math.min(inicio + intervalo, dia.fin) };
  const libres = huecosLibres(base.inicio, base.fin, citas);
  if (libres.length !== 1) return null;
  const [libre] = libres;
  const valido = bloqueoSigueLasHoras(
    { apertura: dia.inicio, cierre: dia.fin, intervalo, ocupados: citas },
    libre.inicio,
    libre.fin,
  );
  return valido ? libre : null;
};
