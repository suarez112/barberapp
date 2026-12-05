// Fechas y meses que se ELIGEN en Superadmin (sin imports de la app: se prueban con `npm test`).

const MESES_LARGOS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

// "YYYY-MM-DD" de hoy en la zona dada (no en la del navegador). Zona inválida: Colombia.
export const hoyEnZona = (zona: string, ahora: Date = new Date()): string => {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: zona }).format(ahora);
  } catch {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(ahora);
  }
};

const dos = (n: number) => String(n).padStart(2, "0");

// "2027-01-31" + 365 días -> "2028-01-31" (en UTC: sin cambios de horario)
export const sumarDiasAFecha = (fecha: string, dias: number): string => {
  const [a, m, d] = fecha.split("-").map(Number);
  const r = new Date(Date.UTC(a, m - 1, d + dias));
  return `${r.getUTCFullYear()}-${dos(r.getUTCMonth() + 1)}-${dos(r.getUTCDate())}`;
};

// Horas del día cada 15 minutos: "00:00", "00:15" … "23:45"
export const HORAS_DEL_DIA: string[] = Array.from({ length: 96 }, (_, i) => `${dos(Math.floor(i / 4))}:${dos((i % 4) * 15)}`);

export type OpcionMes = { valor: string; etiqueta: string };

// "Todos los meses" y luego el mes actual y los anteriores, del más reciente al más antiguo.
// El valor es "AAAA-MM", justo lo que espera el backend ("" = sin filtro de mes).
export const opcionesDeMes = (zona: string, cantidad = 24, ahora: Date = new Date()): OpcionMes[] => {
  const [anio, mes] = hoyEnZona(zona, ahora).split("-").map(Number);
  const opciones: OpcionMes[] = [{ valor: "", etiqueta: "Todos los meses" }];
  for (let i = 0; i < cantidad; i++) {
    const total = anio * 12 + (mes - 1) - i;
    const a = Math.floor(total / 12);
    const m = total % 12;
    const nombre = MESES_LARGOS[m];
    opciones.push({ valor: `${a}-${dos(m + 1)}`, etiqueta: `${nombre[0].toUpperCase()}${nombre.slice(1)} ${a}` });
  }
  return opciones;
};
