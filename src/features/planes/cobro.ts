import type { Suscripcion } from "../cuenta/api";
import type { NivelPlan, PrecioPlan, ProximoProfesional, RespuestaFunciones, RespuestaPlanes } from "./api";

// Cuentas del cobro por profesional para mostrar en pantalla. Los precios y el cargo al sumar un
// profesional los calcula el backend (/planes y /funciones): aquí no se escribe ninguna cifra.

export const nivelPara = (planes: RespuestaPlanes, profesionales: number): NivelPlan =>
  planes.niveles.find((n) => profesionales <= n.profesionalesHasta) ?? planes.niveles[planes.niveles.length - 1];

// Un negocio paga como mínimo un profesional
export const precioPara = (planes: RespuestaPlanes, profesionales: number): PrecioPlan => {
  const n = Math.min(Math.max(profesionales, 1), planes.maximoProfesionales);
  return planes.precios.find((p) => p.profesionales === n) ?? planes.precios[planes.precios.length - 1];
};

// Máximo de profesionales que atienden: el de /planes; si no cargó, lo que dice la suscripción
// (los de hoy más el cupo libre, que el backend calcula con el mismo máximo). null si no se sabe.
export const maximoProfesionales = (
  planes: Pick<RespuestaPlanes, "maximoProfesionales"> | null | undefined,
  suscripcion: Pick<Suscripcion, "profesionalesCobrados" | "cupoDisponible"> | null | undefined,
): number | null => {
  if (planes) return planes.maximoProfesionales;
  if (suscripcion) return suscripcion.profesionalesCobrados + Math.max(0, suscripcion.cupoDisponible);
  return null;
};

// Descuento por pagar el año, para mostrar: 0.1 -> "10 %", 0.125 -> "12,5 %". null si no hay (0, falta o
// no es un número): entonces no se habla de ahorro. El espacio antes de "%" no parte la línea.
export const textoDescuentoAnual = (descuento: number | null | undefined): string | null =>
  typeof descuento === "number" && descuento > 0
    ? `${(descuento * 100).toLocaleString("es-CO", { maximumFractionDigits: 2 })} %`
    : null;

const pesos = (n: number) => `$${Math.round(n).toLocaleString("es-CO")}`;

// Sin datos del backend (ya está en el máximo o falló la consulta) no se inventa ninguna cifra
export const SIN_MONTO = "Esto suma un profesional a tu cobro. Verás el valor exacto en tu próxima orden de pago.";

// Datos de la suscripción de los que sale la cotización del próximo profesional (/funciones): nivel,
// profesionales cobrados y pagados, periodo y días que faltan. Si cambia alguno, hay que volver a pedirla.
export const insumosCobro = (s: Suscripcion | null) =>
  s ? [s.planEquipo.id, s.profesionalesCobrados, s.profesionalesPagados, s.plan, s.diasRestantes].join("|") : "";

// Si /funciones falla, la cotización anterior ya no vale (el aviso muestra SIN_MONTO); las funciones del
// plan se conservan para no cerrar candados por un error de red
export const sinCotizacion = (d: RespuestaFunciones | null): RespuestaFunciones | null =>
  d && { ...d, proximoProfesional: null };

// Texto del aviso antes de confirmar que se suma a alguien (de /funciones → proximoProfesional)
export const textoCargoNuevo = (p: ProximoProfesional | null | undefined) => {
  if (!p) return SIN_MONTO;
  const sufijo = p.periodo === "mensual" ? "al mes" : "al año";
  const dias =
    p.diasRestantes === null
      ? "a los días que faltan"
      : p.diasRestantes === 1
        ? "al día que falta"
        : `a los ${p.diasRestantes} días que faltan`;
  const hoy =
    p.cargoHoy === null
      ? "Ahora no se te cobra nada por este profesional."
      : `Se te cobrará ${pesos(p.cargoHoy)} ahora (valor proporcional ${dias} de tu periodo; el mínimo es ${pesos(p.cargoMinimo)}).`;
  return `${hoy}\nDesde tu próxima renovación pagarás ${pesos(p.nuevoValorPeriodo)} ${sufijo}.`;
};

export const AVISO_SIN_REEMBOLSO =
  "No se devuelve dinero por lo ya pagado. Tu próxima renovación se ajusta a los profesionales que queden.";
