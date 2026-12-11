import { request } from "../../services/api/http";
import type { DatosTarifaNueva } from "./tarifas";

const BASE = "/api/v1/superadmin";

export type EstadoNegocio = "prueba" | "activo" | "vencido" | "suspendido" | "cancelado";
// "por_vencer" solo existe como filtro de la lista
export type FiltroEstado = EstadoNegocio | "por_vencer";
export type PlanEquipoId = "emprendedor" | "equipo" | "pro";
export type Periodo = "mensual" | "anual";

export type Pagina<T> = { total: number; pagina: number; limite: number; datos: T[] };

export type SesionSuperadmin = {
  token: string;
  expiraEnSegundos: number;
  // Minutos sin actividad tras los que el servidor cierra la sesión
  inactividadMinutos?: number;
  superadmin: { id: string; correo: string };
};

export type ResumenPlataforma = {
  totalNegocios: number;
  enPrueba: number;
  activos: number;
  vencidos: number;
  suspendidos: number;
  // Negocios cuya cuenta eliminó su administrador. enPrueba + activos + vencidos + suspendidos + cancelados = totalNegocios
  cancelados: number;
  nuevosEsteMes: number;
  porVencerEn7Dias: number;
  citasHoy: number;
};

export type NegocioPorVencer = {
  id: string;
  nombre: string;
  codigoAcceso: string;
  estado: EstadoNegocio;
  diasRestantes: number;
  fechaFin: string | null;
  // Igual que en la lista de negocios (si el backend lo envía): negativo = ya venció
  diasDesdeFin?: number | null;
};

// Cifras agregadas para los gráficos del Inicio (nunca datos de clientes)
export type EstadisticasPlataforma = {
  negociosNuevosPorMes: { mes: string; total: number }[];
  negociosPorEstado: { estado: EstadoNegocio; total: number }[];
  negociosPorPlan: { plan: PlanEquipoId; nombre: string; total: number; activos: number }[];
  citasPorDia: { dia: string; total: number }[];
  topDepartamentos: { departamento: string; total: number }[];
  conversionPruebaAPlan: { pruebasTerminadas: number; convertidos: number; tasaPorcentaje: number | null };
  vencenEn7Dias: { total: number; negocios: NegocioPorVencer[] };
  ingresoMensualEstimado: {
    estimado: boolean;
    moneda: string;
    total: number;
    detalle: { plan: PlanEquipoId; periodo: Periodo; negocios: number; ingreso: number }[];
    nota: string;
  };
};

// Lo cobrado por cada método de pago. La cortesía no es ingreso: solo trae cuántas hubo.
export type MontoMetodo = { monto: number; cantidad: number };
export type PorMetodo = {
  pasarela: MontoMetodo;
  transferencia: MontoMetodo;
  efectivo: MontoMetodo;
  cortesia: { cantidad: number };
};

// Cifras de un mes o un año: bruto, comisión estimada de la pasarela y neto (bruto - comisión)
export type CifrasIngreso = {
  bruto: number;
  comisionPasarela: number;
  neto: number;
  total: number;
  activaciones: number;
  cargosPagados: number;
  // Desglose por método (backend con pagos reales; un backend anterior no lo envía)
  porMetodo?: PorMetodo;
};

// Ingresos antiguos sin método de pago registrado: valen el precio de lista y NO suman al total real
export type SinClasificar = {
  total: number;
  activaciones: number;
  cargos: number;
  porMes: { mes: string; total: number; activaciones: number; cargos: number }[];
  nota: string;
};

// GET /superadmin/ingresos. Con estimado = false son pagos reales (pasarela, transferencia y efectivo);
// sin el campo o en true son la suma del precio de lista de cada activación (backend anterior).
export type IngresosPlataforma = CifrasIngreso & {
  estimado?: boolean;
  sinClasificar?: SinClasificar;
  moneda: string;
  porMes: (CifrasIngreso & { mes: string })[]; // últimos 12, el actual al final
  porAnio: (CifrasIngreso & { anio: number })[];
  mejorMes: (CifrasIngreso & { mes: string }) | null;
  mejorAnio: (CifrasIngreso & { anio: number }) | null;
  // promedioPorNegocio is null when there are no active businesses
  profesionales: { cobradosEnTotal: number; promedioPorNegocio: number | null };
  // Mensual estimado por negocio activo (el anual cuenta 1/12); bruto/neto are null without active businesses
  ingresoPromedioPorNegocio: { bruto: number | null; neto: number | null } | null;
  // Un grupo por cada número de profesionales cobrados, de 1 al máximo de la tarifa vigente; "ingresoMensual" es estimado
  // y cuenta solo los negocios activos del grupo (el anual cuenta 1/12)
  negociosPorProfesionales: {
    profesionales: number;
    nivel: PlanEquipoId;
    negocios: number;
    activos: number;
    ingresoMensual: { bruto: number; comisionPasarela: number; neto: number };
  }[];
  mensualVsAnual: { mensual: number; anual: number };
  cargosProporcionalesDelMes: {
    mes: string;
    pendientes: { cantidad: number; total: number };
    pagados: { cantidad: number; total: number };
  };
  nota: string;
};

export type NegocioResumen = {
  id: string;
  nombre: string;
  codigoAcceso: string;
  planEquipo: { id: string; nombre: string; cupo: number };
  plan: Periodo | null;
  estado: EstadoNegocio;
  diasRestantes: number | null;
  // Fin real de la prueba o del plan ("2026-11-25"), también si ya venció; null sin fecha
  fechaFin?: string | null;
  // fechaFin menos hoy: negativo = vencido hace N días, 0 = vence hoy, positivo = faltan N días
  diasDesdeFin?: number | null;
  cupoUsado: number;
  // Precio mensual de hoy según los profesionales cobrados (lo calcula el backend)
  precioMensual?: number;
  // Zona horaria del negocio (IANA, ej. "America/Bogota"): sus fechas se cuentan en ella
  zonaHoraria?: string;
  // País del negocio (ISO de 2 letras, ej. "CO", "VE"); si no viene, se deduce de la zona
  pais?: string;
  municipio: string | null;
  departamento: string | null;
  fechaRegistro: string;
};

export type ActividadItem = {
  id: string;
  superadmin: string;
  accion: AccionActividad;
  negocio: { id: string; codigoAcceso: string; nombre: string } | null;
  referencia: string | null;
  detalle: Record<string, unknown> | null;
  motivo: string | null;
  fecha: string;
};

export type NegocioDetalle = NegocioResumen & {
  categoria: string | null;
  // WhatsApp de contacto del negocio; whatsappUrl es el enlace wa.me listo (null sin número)
  contacto?: { whatsapp: string | null; whatsappUrl: string | null } | null;
  direccion: string | null;
  administradora: { nombre: string; correo: string | null };
  suscripcion: {
    estadoGuardado: string;
    fechaPago: string | null;
    fechaFin: string | null;
    finDePrueba: string | null;
    // null en negocios que nunca pasaron de la prueba a un plan
    diasPruebaSumados: number | null;
  };
  suspension: { desde: string; motivo: string | null } | null;
  equipo: { activos: number; cupo: number; administradores: number; empleados: number };
  cifras: {
    clientes: number;
    servicios: number;
    productos: number;
    citas: {
      total: number;
      confirmadas: number;
      completadas: number;
      canceladas: number;
      esteMes: number;
      ultima: string | null;
    };
    ventas: { total: number; esteMes: number };
  };
  actividadReciente: ActividadItem[];
};

export type EstadoPqrs = "recibida" | "en_proceso" | "resuelta" | "cerrada";

export type PqrsAdmin = {
  radicado: string;
  tipo: string;
  estado: EstadoPqrs;
  mensaje: string;
  nombre: string;
  contacto: string;
  conCuenta: boolean;
  respuesta: string | null;
  respondidaEn: string | null;
  creadaEn: string;
  actualizadaEn: string;
};

// El backend guarda el nombre de la acción como texto libre (también incluye acciones del sistema,
// de pagos, de categorías y comandos "cmd_*"), así que no se limita a una lista fija.
// Los nombres legibles están en formato.ts (nombreAccion).
export type AccionActividad = string;

// Arma "?a=1&b=2" sin los valores vacíos
const consulta = (params: Record<string, string | number | undefined>) => {
  const partes = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== "")
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`);
  return partes.length ? `?${partes.join("&")}` : "";
};

export const iniciarSesionSuperadmin = (correo: string, clave: string, codigo: string) =>
  request<SesionSuperadmin>(`${BASE}/login`, { method: "POST", body: { correo, clave, codigo } });

export const obtenerResumen = (token: string, signal?: AbortSignal) =>
  request<ResumenPlataforma>(`${BASE}/resumen`, { token, signal });

export const obtenerEstadisticas = (token: string, signal?: AbortSignal) =>
  request<EstadisticasPlataforma>(`${BASE}/estadisticas`, { token, signal });

export const obtenerIngresos = (token: string, signal?: AbortSignal) =>
  request<IngresosPlataforma>(`${BASE}/ingresos`, { token, signal });

// Cierra la sesión también en el servidor: el token deja de servir
export const cerrarSesionSuperadmin = (token: string) =>
  request<{ mensaje: string }>(`${BASE}/logout`, { method: "POST", token, tiempoLimiteMs: 5000 });

export const listarNegocios = (
  token: string,
  filtros: { buscar?: string; estado?: FiltroEstado | ""; pagina: number; limite: number },
  signal?: AbortSignal,
) => request<Pagina<NegocioResumen>>(`${BASE}/negocios${consulta(filtros)}`, { token, signal });

export const obtenerNegocio = (token: string, id: string, signal?: AbortSignal) =>
  request<NegocioDetalle>(`${BASE}/negocios/${encodeURIComponent(id)}`, { token, signal });

type RespuestaAccion = { mensaje: string; negocio: NegocioResumen };

const accion = (token: string, id: string, ruta: string, body: object) =>
  request<RespuestaAccion>(`${BASE}/negocios/${encodeURIComponent(id)}/${ruta}`, {
    method: "POST",
    body,
    token,
  });

export type MetodoPagoManual = "transferencia" | "efectivo" | "cortesia";

// Con metodoPago es un pago manual: transferencia y efectivo llevan el monto (> 0); la cortesía no lo lleva
export const activarPlan = (
  token: string,
  id: string,
  datos: { periodo: Periodo; motivo?: string; metodoPago?: MetodoPagoManual; monto?: number; referenciaPago?: string },
) => accion(token, id, "plan", datos);

export const extenderPrueba = (token: string, id: string, datos: { dias: number; motivo?: string }) =>
  accion(token, id, "extender-prueba", datos);

export const suspenderNegocio = (token: string, id: string, motivo: string) =>
  accion(token, id, "suspender", { motivo });

export const reactivarNegocio = (token: string, id: string, motivo: string) =>
  accion(token, id, "reactivar", { motivo });

export const listarPqrs = (
  token: string,
  filtros: { estado?: EstadoPqrs | ""; tipo?: string; pagina: number; limite: number },
  signal?: AbortSignal,
) => request<Pagina<PqrsAdmin>>(`${BASE}/pqrs${consulta(filtros)}`, { token, signal });

export const obtenerPqrs = (token: string, radicado: string, signal?: AbortSignal) =>
  request<PqrsAdmin>(`${BASE}/pqrs/${encodeURIComponent(radicado)}`, { token, signal });

export const responderPqrs = (
  token: string,
  radicado: string,
  datos: { estado: EstadoPqrs; respuesta?: string },
) =>
  request<{ mensaje: string; pqrs: PqrsAdmin }>(`${BASE}/pqrs/${encodeURIComponent(radicado)}`, {
    method: "PATCH",
    body: datos,
    token,
  });

export const listarActividad = (
  token: string,
  filtros: { accion?: AccionActividad | ""; desde?: string; hasta?: string; pagina: number; limite: number },
  signal?: AbortSignal,
) => request<Pagina<ActividadItem>>(`${BASE}/actividad${consulta(filtros)}`, { token, signal });

export type CategoriaAdmin = { id: string; nombre: string; activa: boolean };

export const listarCategoriasAdmin = (token: string, signal?: AbortSignal) =>
  request<CategoriaAdmin[]>(`${BASE}/categorias`, { token, signal });

export const crearCategoria = (token: string, nombre: string) =>
  request<{ mensaje: string; categoria: CategoriaAdmin }>(`${BASE}/categorias`, {
    method: "POST",
    body: { nombre },
    token,
  });

// Las categorías no se borran: se desactivan con activa = false
export const editarCategoria = (
  token: string,
  id: string,
  cambios: { nombre?: string; activa?: boolean },
) =>
  request<{ mensaje: string; categoria: CategoriaAdmin }>(
    `${BASE}/categorias/${encodeURIComponent(id)}`,
    { method: "PATCH", body: cambios, token },
  );

export type EstadoPago = "pendiente" | "aprobada" | "rechazada" | "anulada";

// Una orden de pago (pasarela). monto en pesos; activadaEn es null mientras no activó el plan.
export type PagoAdmin = {
  referencia: string;
  negocio: { id: string; codigoAcceso: string; nombre: string };
  proveedor: string;
  periodo: Periodo;
  profesionales: number;
  monto: number;
  moneda: string;
  estado: EstadoPago;
  idExterno: string | null;
  creadaEn: string;
  activadaEn: string | null;
  zonaHoraria?: string;
};

// De la más reciente a la más antigua; mes en formato AAAA-MM
export const listarPagos = (
  token: string,
  filtros: { estado?: EstadoPago | ""; negocio?: string; mes?: string; pagina: number; limite: number },
  signal?: AbortSignal,
) => request<Pagina<PagoAdmin>>(`${BASE}/pagos${consulta(filtros)}`, { token, signal });

export type ResultadoResincronizar = "activada" | "ya_aprobada" | "rechazada" | "anulada" | "pendiente" | "sin_registro";

// Pregunta a la pasarela por el pago; si está aprobado, activa el plan (sin duplicar nada)
export const resincronizarPago = (token: string, referencia: string) =>
  request<{ resultado: ResultadoResincronizar; mensaje: string; pago: PagoAdmin }>(
    `${BASE}/pagos/${encodeURIComponent(referencia)}/resincronizar`,
    { method: "POST", token },
  );

// ---- Tarifas (precios con historial; nunca se editan: un cambio es una tarifa nueva) ----

export type EstadoTarifa = "vigente" | "programada" | "anterior";

export type Tarifa = {
  id: string;
  precioPrimerProfesional: number;
  precioProfesionalAdicional: number;
  // 0.1 = 10 % menos pagando por año
  descuentoAnual: number;
  cargoMinimo: number;
  maxProfesionales: number;
  // ISO con la zona de la plataforma (zonaHoraria)
  vigenteDesde: string;
  // Correo del superadmin que la creó
  creadaPor: string;
  motivo: string;
  creadaEn: string;
  estado: EstadoTarifa;
};

export type RespuestaTarifas = {
  vigente: Tarifa | null;
  // De la más próxima a la más lejana
  programadas: Tarifa[];
  // Todas, de la vigencia más reciente a la más antigua
  historial: Tarifa[];
  // Zona en la que se muestran y se escriben las fechas (ej. "America/Bogota")
  zonaHoraria: string;
};

export const listarTarifas = (token: string, signal?: AbortSignal) =>
  request<RespuestaTarifas>(`${BASE}/tarifas`, { token, signal });

// Sin vigenteDesde rige desde ya. Un 400 trae el mensaje en español para mostrar tal cual.
export const crearTarifa = (token: string, datos: DatosTarifaNueva) =>
  request<{ mensaje: string; tarifa: Tarifa }>(`${BASE}/tarifas`, { method: "POST", body: datos, token });
