// Cuentas puras de la pantalla Precios (sin imports de la app: se prueban con `npm test`).

// El backend guarda el descuento anual como fracción (0.1 = 10 %) con máximo 4 decimales,
// así que en porcentaje caben máximo 2 decimales (12,34 % = 0.1234).

// "10" -> 0.1; "12,5" -> 0.125; "12.34" -> 0.1234. null si no es un porcentaje válido.
export const porcentajeADescuento = (texto: string): number | null => {
  const limpio = texto.trim().replace(",", ".");
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(limpio)) return null;
  // En centésimas de punto, enteras: evita restos como 0.12340000000000001
  const centesimas = Math.round(Number(limpio) * 100);
  return centesimas / 10000;
};

// 0.1 -> "10"; 0.125 -> "12,5"; 0.1234 -> "12,34"
export const descuentoAPorcentaje = (descuento: number): string => {
  const centesimas = Math.round(descuento * 10000);
  const entero = Math.floor(centesimas / 100);
  const resto = centesimas % 100;
  if (resto === 0) return String(entero);
  return `${entero},${String(resto).padStart(2, "0").replace(/0$/, "")}`;
};

// Desfase en minutos de una zona horaria en un instante (ej. America/Bogota: -300)
const desfaseMinutos = (zona: string, instante: Date): number => {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: zona,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
    hourCycle: "h23",
  }).formatToParts(instante);
  const p = Object.fromEntries(partes.map((x) => [x.type, Number(x.value)]));
  const comoUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((comoUtc - Math.floor(instante.getTime() / 1000) * 1000) / 60000);
};

const dos = (n: number) => String(n).padStart(2, "0");

// Fecha "AAAA-MM-DD" y hora "HH:MM" leídas en la zona del backend -> ISO con zona
// ("2027-01-01T00:00:00-05:00"). null si la fecha o la hora no existen.
export const fechaHoraAIso = (fecha: string, hora: string, zona: string): string | null => {
  const f = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha.trim());
  const h = /^(\d{1,2}):(\d{2})$/.exec(hora.trim());
  if (!f || !h) return null;
  const [anio, mes, dia, horas, minutos] = [f[1], f[2], f[3], h[1], h[2]].map(Number);
  if (horas > 23 || minutos > 59) return null;
  const local = Date.UTC(anio, mes - 1, dia, horas, minutos);
  const comprobada = new Date(local);
  // 2027-02-30 no existe: Date la corre al mes siguiente
  if (comprobada.getUTCMonth() !== mes - 1 || comprobada.getUTCDate() !== dia) return null;
  // El desfase de la zona en ese momento (se recalcula una vez por si cruza un cambio de horario)
  let desfase = desfaseMinutos(zona, new Date(local));
  desfase = desfaseMinutos(zona, new Date(local - desfase * 60000));
  const signo = desfase < 0 ? "-" : "+";
  const abs = Math.abs(desfase);
  return `${anio}-${dos(mes)}-${dos(dia)}T${dos(horas)}:${dos(minutos)}:00${signo}${dos(Math.floor(abs / 60))}:${dos(abs % 60)}`;
};

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

// "10 nov 2026 · 11:37" en la zona que dice el backend (no en la del navegador)
export const formatearFechaEnZona = (valor: string | null | undefined, zona: string): string => {
  if (!valor) return "—";
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return valor;
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: zona,
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(fecha)
      .map((x) => [x.type, x.value]),
  );
  // Espacios que no parten la línea: la fecha nunca se corta en dos renglones
  return `${Number(p.day)} ${MESES[Number(p.month) - 1]} ${p.year} · ${p.hour}:${p.minute}`.replace(/ /g, " ");
};

// La tarifa inicial la crea el backend con vigente_desde = 2000-01-01T00:00:00Z (migración 039_tarifas)
// para que rija desde siempre; en la zona de Bogotá esa fecha sale "31 dic 1999 · 19:00". Una tarifa
// nueva nunca puede tener esa fecha (el backend rechaza fechas pasadas): se reconoce por ese instante.
const INICIO_TARIFAS = Date.UTC(2000, 0, 1);

export const esTarifaInicial = (vigenteDesde: string | null | undefined): boolean =>
  !!vigenteDesde && new Date(vigenteDesde).getTime() === INICIO_TARIFAS;

// "Rige desde" de una tarifa: la inicial dice "Desde el inicio"; las demás, su fecha en la zona
export const textoRigeDesde = (vigenteDesde: string, zona: string): string =>
  esTarifaInicial(vigenteDesde) ? "Desde el inicio" : formatearFechaEnZona(vigenteDesde, zona);

// Lo que se escribe en el formulario de una tarifa nueva
export type CamposTarifa = {
  primer: string;
  adicional: string;
  descuento: string;
  cargoMinimo: string;
  maximo: string;
  // "ahora" o "fecha" (entonces cuentan fecha y hora)
  desde: "ahora" | "fecha";
  fecha: string;
  hora: string;
  motivo: string;
};

export type DatosTarifaNueva = {
  precioPrimerProfesional: number;
  precioProfesionalAdicional: number;
  descuentoAnual: number;
  cargoMinimo: number;
  maxProfesionales: number;
  vigenteDesde?: string;
  motivo: string;
};

export type ErroresTarifa = Partial<Record<keyof CamposTarifa, string>>;

// "35.000" -> 35000; NaN si está vacío
const leerPesos = (texto: string) => {
  const digitos = texto.replace(/\D/g, "");
  return digitos ? Number(digitos) : NaN;
};

// Lo básico antes de enviar (vacíos, formatos y cargo mínimo <= adicional). El resto lo valida el
// backend y su mensaje se muestra tal cual.
export const validarTarifa = (
  c: CamposTarifa,
  zona: string,
  ahora: Date = new Date(),
): { errores: ErroresTarifa; datos: DatosTarifaNueva | null } => {
  const errores: ErroresTarifa = {};
  const primer = leerPesos(c.primer);
  const adicional = leerPesos(c.adicional);
  const cargo = leerPesos(c.cargoMinimo);
  const maximo = leerPesos(c.maximo);
  const descuento = porcentajeADescuento(c.descuento);

  if (!(primer > 0)) errores.primer = "Escribe el precio del primer profesional.";
  if (!(adicional > 0)) errores.adicional = "Escribe el precio de cada profesional adicional.";
  if (c.descuento.trim() === "") errores.descuento = "Escribe el descuento anual (0 si no hay).";
  else if (descuento === null) errores.descuento = "Escribe un porcentaje, por ejemplo 10 o 12,5 (máximo 2 decimales).";
  if (!(cargo > 0)) errores.cargoMinimo = "Escribe el cargo mínimo.";
  else if (adicional > 0 && cargo > adicional) {
    errores.cargoMinimo = "El cargo mínimo no puede ser mayor que el precio del profesional adicional.";
  }
  if (!(maximo > 0)) errores.maximo = "Escribe el máximo de profesionales.";

  let vigenteDesde: string | undefined;
  if (c.desde === "fecha") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(c.fecha.trim())) errores.fecha = "Elige la fecha en el calendario.";
    if (!/^\d{1,2}:\d{2}$/.test(c.hora.trim())) errores.hora = "Elige la hora.";
    if (!errores.fecha && !errores.hora) {
      vigenteDesde = fechaHoraAIso(c.fecha, c.hora, zona) ?? undefined;
      if (!vigenteDesde) errores.fecha = "Esa fecha u hora no existe.";
      else if (new Date(vigenteDesde).getTime() < ahora.getTime()) {
        vigenteDesde = undefined;
        errores.fecha = "Esa fecha y hora ya pasaron. Elige un momento desde ahora en adelante.";
      }
    }
  }
  if (!c.motivo.trim()) errores.motivo = "Escribe el motivo del cambio.";

  if (Object.keys(errores).length > 0) return { errores, datos: null };
  return {
    errores,
    datos: {
      precioPrimerProfesional: primer,
      precioProfesionalAdicional: adicional,
      descuentoAnual: descuento as number,
      cargoMinimo: cargo,
      maxProfesionales: maximo,
      ...(vigenteDesde ? { vigenteDesde } : {}),
      motivo: c.motivo.trim(),
    },
  };
};
