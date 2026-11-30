import { nivelPara, precioPara } from "../planes/cobro";
import { RespuestaPlanes } from "../planes/api";
import { NegocioDetalle, Periodo } from "./api";

// Lo que resultará de "Activar plan", para mostrarlo ANTES de confirmar. Es una estimación con la
// misma regla del backend (activarPlanEmpresa); quien activa y cobra de verdad es el backend.
// - Precio y nivel: de los profesionales que atienden clientes hoy (mínimo uno).
// - Fin: 1 mes o 1 año contados desde el fin de la prueba o del plan vigente, o desde hoy si ya pasó.
export type VistaPreviaPlan = { precio: number; nivel: string; fin: string };

// "YYYY-MM-DD" de hoy en la zona del negocio
const hoyEn = (zona: string) => {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: zona }).format(new Date());
  } catch {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
  }
};

// Suma meses como PostgreSQL ("+ interval '1 month'"): si el día no existe, queda el último del mes
const sumarMeses = (fecha: string, meses: number) => {
  const [a, m, d] = fecha.split("-").map(Number);
  const total = m - 1 + meses;
  const anio = a + Math.floor(total / 12);
  const mes = ((total % 12) + 12) % 12;
  const ultimo = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
  const dia = Math.min(d, ultimo);
  return `${anio}-${String(mes + 1).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
};

export function calcularVistaPreviaPlan(
  negocio: NegocioDetalle,
  periodo: Periodo,
  planes: RespuestaPlanes,
): VistaPreviaPlan | null {
  const hoy = hoyEn(negocio.zonaHoraria ?? "America/Bogota");
  const estado = negocio.suscripcion.estadoGuardado;
  // En prueba o con plan, el backend envía en fechaFin el día en que terminan ("YYYY-MM-DD")
  const fechaFin = negocio.suscripcion.fechaFin?.slice(0, 10) ?? null;
  if (fechaFin !== null && !/^\d{4}-\d{2}-\d{2}$/.test(fechaFin)) return null;
  const base = (estado === "trial" || estado === "activa") && fechaFin && fechaFin > hoy ? fechaFin : hoy;
  const profesionales = Math.max(negocio.cupoUsado ?? 0, 1);
  return {
    precio: precioPara(planes, profesionales)[periodo],
    nivel: nivelPara(planes, profesionales).nombre,
    fin: sumarMeses(base, periodo === "mensual" ? 1 : 12),
  };
}
