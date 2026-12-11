// "Hoy" y fechas en la zona horaria del negocio (IANA, ej. "America/Caracas"), como las
// cuenta el backend. Sin imports de la app: se prueba con `npm test`.

// Zona de la plataforma (superadmin, documentos legales) y la que se usa sin negocio o sin zona
export const ZONA_PLATAFORMA = "America/Bogota";

// Desfase fijo en horas (zonas sin horario de verano), por si el motor no trae zonas en Intl
const DESFASE_HORAS: Record<string, number> = {
  "America/Bogota": -5,
  "America/Caracas": -4,
};

const conDesfase = (ms: number, horas: number) =>
  new Date(ms + horas * 60 * 60 * 1000).toISOString().slice(0, 10);

// Un Intl.DateTimeFormat por zona ya normalizada (crearlo es costoso). Se guarda el formateador,
// no la fecha: cada llamada formatea el instante que recibe. Las zonas inválidas no se guardan
// (fechaEn las cambia por Bogotá), así la caché solo crece con zonas reales.
const formateadores = new Map<string, Intl.DateTimeFormat>();

const formateadorDe = (zona: string): Intl.DateTimeFormat | null => {
  const guardado = formateadores.get(zona);
  if (guardado) return guardado;
  try {
    const nuevo = new Intl.DateTimeFormat("en-US", {
      timeZone: zona,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    formateadores.set(zona, nuevo);
    return nuevo;
  } catch {
    return null;
  }
};

// "YYYY-MM-DD" con Intl; null si la zona no es válida o el motor no la entiende
const conIntl = (ms: number, zona: string): string | null => {
  const formateador = formateadorDe(zona);
  if (!formateador) return null;
  try {
    const partes = formateador.formatToParts(new Date(ms));
    const parte = (tipo: string) => partes.find((p) => p.type === tipo)?.value;
    const fecha = `${parte("year")}-${parte("month")}-${parte("day")}`;
    return /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? fecha : null;
  } catch {
    return null;
  }
};

const enZona = (ms: number, zona: string): string | null =>
  conIntl(ms, zona) ?? (zona in DESFASE_HORAS ? conDesfase(ms, DESFASE_HORAS[zona]) : null);

// Fecha de un instante en la zona dada: "2026-12-10T01:30:00Z" en America/Caracas -> "2026-12-09".
// Sin zona, o con una que no se reconoce, se usa la de Bogotá.
export const fechaEn = (ms: number, zona?: string | null): string =>
  enZona(ms, zona?.trim() || ZONA_PLATAFORMA) ?? enZona(ms, ZONA_PLATAFORMA) ?? conDesfase(ms, -5);

// Hoy en la zona del negocio ("YYYY-MM-DD")
export const hoyEn = (zona?: string | null, ahora: number = Date.now()): string => fechaEn(ahora, zona);
