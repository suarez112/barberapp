import { textoDescuentoAnual } from "../planes/cobro";
import { AccionActividad, EstadoNegocio, EstadoPago, EstadoPqrs, FiltroEstado } from "./api";

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

// Partes de una fecha con hora, en hora de Colombia (reloj de 24 horas)
const PARTES_BOGOTA = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "America/Bogota",
});

// Un solo formato en todo el panel: "10 nov 2026" y, con hora, "10 nov 2026 · 11:37".
// Una fecha sin hora se lee tal cual (sin pasar por Date, que la correría un día por la zona
// horaria); una con hora se muestra en hora de Colombia.
export const formatearFecha = (valor: string | null | undefined, conHora = false) => {
  if (!valor) return "—";
  const soloFecha = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  if (soloFecha) return `${Number(soloFecha[3])} ${MESES[Number(soloFecha[2]) - 1]} ${soloFecha[1]}`;
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return valor;
  const p = Object.fromEntries(PARTES_BOGOTA.formatToParts(fecha).map((x) => [x.type, x.value]));
  const dia = `${Number(p.day)} ${MESES[Number(p.month) - 1]} ${p.year}`;
  // Espacios que no parten la línea: la fecha nunca se corta en dos renglones
  return (conHora ? `${dia} · ${p.hour}:${p.minute}` : dia).replace(/ /g, " ");
};

// "2026-09" -> "sep 26"
export const formatearMes = (mes: string) => {
  const [anio, numero] = mes.split("-");
  return `${MESES[Number(numero) - 1] ?? mes} ${anio?.slice(2) ?? ""}`.trim();
};

// "2026-09-21" -> "21 sep"
export const formatearDiaMes = (dia: string) => {
  const [, mes, numero] = dia.split("-");
  return `${Number(numero)} ${MESES[Number(mes) - 1] ?? ""}`.trim();
};

// A missing value (null/undefined/NaN, e.g. an average with an empty database) shows "—" instead of crashing.
const esNumero = (n: number | null | undefined): n is number => typeof n === "number" && !Number.isNaN(n);
export const formatearNumero = (n: number | null | undefined) => (esNumero(n) ? n.toLocaleString("es-CO") : "—");
export const formatearPesos = (n: number | null | undefined) => (esNumero(n) ? `$${n.toLocaleString("es-CO")}` : "—");
// Versión corta para ejes de gráficos angostos: $0, $500 mil, $1,2 M
export const formatearPesosCorto = (n: number) => {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toLocaleString("es-CO", { maximumFractionDigits: 1 })} M`;
  if (n >= 1_000) return `$${(n / 1_000).toLocaleString("es-CO", { maximumFractionDigits: 0 })} mil`;
  return `$${n.toLocaleString("es-CO")}`;
};

const textoDias = (n: number) => `${n} ${n === 1 ? "día" : "días"}`;

// Vencimiento a partir de diasDesdeFin (fecha de fin menos hoy): "Venció hace 5 días", "Vence hoy",
// "Vence en 3 días". Sin dato, "—".
export const textoVencimiento = (diasDesdeFin: number | null | undefined) => {
  if (typeof diasDesdeFin !== "number" || Number.isNaN(diasDesdeFin)) return "—";
  if (diasDesdeFin < 0) return `Venció hace ${textoDias(Math.abs(diasDesdeFin))}`;
  if (diasDesdeFin === 0) return "Vence hoy";
  return `Vence en ${textoDias(diasDesdeFin)}`;
};

// Días hasta el fin de un negocio: diasDesdeFin si el backend lo envía; si no, diasRestantes (nunca negativo)
export const diasHastaFin = (n: { diasDesdeFin?: number | null; diasRestantes: number | null }) =>
  typeof n.diasDesdeFin === "number" ? n.diasDesdeFin : n.diasRestantes;

// Tono de una insignia de estado: el punto de color sale de colors.<tono>Texto (cambia con el tema)
export type TonoEstado = "info" | "exito" | "peligro" | "aviso" | "apagado" | "cancelado";

// Nombre y tono de cada estado de un negocio. Cada estado tiene los suyos: ninguno cae en "Vencido".
export const ESTADOS_NEGOCIO: Record<EstadoNegocio, { texto: string; tono: TonoEstado; plural: string }> = {
  prueba: { texto: "En prueba", tono: "info", plural: "En prueba" },
  activo: { texto: "Activo", tono: "exito", plural: "Activos" },
  vencido: { texto: "Vencido", tono: "peligro", plural: "Vencidos" },
  suspendido: { texto: "Suspendido", tono: "apagado", plural: "Suspendidos" },
  cancelado: { texto: "Cancelado", tono: "cancelado", plural: "Cancelados" },
};

// Estado de un negocio para mostrar; uno que el panel aún no conoce se muestra con su nombre, en gris
export const estadoNegocio = (estado: string) =>
  ESTADOS_NEGOCIO[estado as EstadoNegocio] ?? { texto: estado, tono: "apagado" as TonoEstado, plural: estado };

export const FILTROS_ESTADO: { id: FiltroEstado | "todos"; label: string }[] = [
  { id: "todos", label: "Todos" },
  { id: "prueba", label: "En prueba" },
  { id: "activo", label: "Activos" },
  { id: "por_vencer", label: "Por vencer" },
  { id: "vencido", label: "Vencidos" },
  { id: "suspendido", label: "Suspendidos" },
  { id: "cancelado", label: "Cancelados" },
];

export type Vencimiento = {
  // Texto completo (columna Vencimiento y fila del detalle): "Vence en 3 días", "Cancelado · pagado hasta 14 nov 2027"
  texto: string;
  // Lo que va tras el nombre del estado en su insignia (sin repetir el estado); undefined si no hay nada que agregar
  detalle?: string;
  // Para la tabla, que ya muestra el estado en su insignia y la fecha en una segunda línea: "Pagado hasta"
  sinFecha?: string;
  // Color del texto: "aviso" o "peligro" solo cuando la fecha pide una acción
  tono: "normal" | "aviso" | "peligro" | "apagado";
};

// Vencimiento de un negocio según su estado. Solo En prueba y Activo llevan cuenta regresiva:
// - Vencido: "Venció hace N días" (nunca "Vence en…").
// - Cancelado: "Cancelado · pagado hasta <fecha>" si su fin es hoy o después, "Cancelado · terminó el <fecha>"
//   si ya pasó y solo "Cancelado" sin fecha.
// - Suspendido: sin cuenta regresiva.
export const vencimientoNegocio = (n: {
  estado: string;
  diasDesdeFin?: number | null;
  diasRestantes: number | null;
  fechaFin?: string | null;
}): Vencimiento => {
  const d = diasHastaFin(n);
  switch (n.estado) {
    case "prueba":
    case "activo": {
      const texto = textoVencimiento(d);
      if (typeof d !== "number") return { texto, tono: "apagado" };
      return { texto, detalle: texto, tono: d < 0 ? "peligro" : d <= 7 ? "aviso" : "normal" };
    }
    case "vencido": {
      if (typeof d === "number" && d < 0) {
        const texto = textoVencimiento(d);
        return { texto, detalle: texto, tono: "peligro" };
      }
      return { texto: "Vencido", tono: "peligro" };
    }
    case "cancelado": {
      if (!n.fechaFin) return { texto: "Cancelado", tono: "apagado" };
      const verbo = typeof d === "number" && d < 0 ? "terminó el" : "pagado hasta";
      const detalle = `${verbo} ${formatearFecha(n.fechaFin)}`;
      return { texto: `Cancelado · ${detalle}`, detalle, sinFecha: verbo === "terminó el" ? "Terminó el" : "Pagado hasta", tono: "apagado" };
    }
    case "suspendido":
      return { texto: "Suspendido", tono: "apagado" };
    default:
      return { texto: "—", tono: "apagado" };
  }
};

export const ESTADOS_PQRS: Record<EstadoPqrs, { texto: string; tono: TonoEstado }> = {
  recibida: { texto: "Recibida", tono: "info" },
  en_proceso: { texto: "En proceso", tono: "aviso" },
  resuelta: { texto: "Resuelta", tono: "exito" },
  cerrada: { texto: "Cerrada", tono: "apagado" },
};

export const ESTADOS_PAGO: Record<EstadoPago, { texto: string; tono: TonoEstado }> = {
  pendiente: { texto: "Pendiente", tono: "aviso" },
  aprobada: { texto: "Aprobada", tono: "exito" },
  rechazada: { texto: "Rechazada", tono: "peligro" },
  anulada: { texto: "Anulada", tono: "apagado" },
};

// Métodos de pago (activación manual del plan y desglose de ingresos)
export const METODOS_PAGO: Record<string, string> = {
  pasarela: "Pasarela",
  transferencia: "Transferencia",
  efectivo: "Efectivo",
  cortesia: "Cortesía",
};

export const FILTROS_PQRS: { id: EstadoPqrs | "todas"; label: string }[] = [
  { id: "todas", label: "Todas" },
  { id: "recibida", label: "Recibidas" },
  { id: "en_proceso", label: "En proceso" },
  { id: "resuelta", label: "Resueltas" },
  { id: "cerrada", label: "Cerradas" },
];

// Todas las acciones que el backend puede registrar en la actividad del superadmin
// (superadmin.servicio, categorias.servicio, pagos.servicio y los comandos de desarrollador "cmd_*").
// Las de pagos manuales y formas de pago son del flujo manual ya retirado: siguen en el historial.
export const ACCIONES: Record<string, string> = {
  inicio_sesion: "Inicio de sesión",
  cerrar_sesion: "Cierre de sesión",
  activar_plan: "Activar plan",
  extender_prueba: "Extender prueba",
  suspender: "Suspender negocio",
  reactivar: "Reactivar negocio",
  responder_pqrs: "Responder PQRS",
  pago_aprobado: "Pago aprobado",
  crear_categoria: "Crear categoría",
  editar_categoria: "Editar categoría",
  crear_tarifa: "Crear tarifa",
  aprobar_pago_manual: "Aprobar pago manual",
  rechazar_pago_manual: "Rechazar pago manual",
  actualizar_formas_pago: "Actualizar formas de pago",
  actualizar_qr_pago: "Actualizar QR de pago",
  resincronizar_pago: "Re-sincronización de pago",
  error_pasarela: "Error al consultar la pasarela",
};

// Resultado de una re-sincronización de pago (detalle.resultado)
const RESULTADOS_RESINCRONIZAR: Record<string, string> = {
  activada: "Plan activado",
  ya_aprobada: "Ya estaba aprobada",
  pendiente: "Sigue pendiente",
  rechazada: "Rechazada",
  anulada: "Anulada",
  aprobada: "Aprobada",
  sin_registro: "Sin registro en la pasarela",
  error_pasarela: "Error al consultar la pasarela",
  inconsistente: "No coincide con la orden",
  error: "Error",
};

// Acciones de los comandos de desarrollador (el backend las guarda como "cmd_<accion>")
const ACCIONES_COMANDO: Record<string, string> = {
  cmd_activar_plan: "Comando: activar plan",
  cmd_pagar_cargos: "Comando: pagar cargos",
  cmd_cifrar_contrasenas: "Comando: cifrar contraseñas",
  cmd_recifrar_2fa: "Comando: recifrar claves 2FA",
  cmd_crear_superadmin: "Comando: crear superadmin",
  cmd_reiniciar_superadmin: "Comando: reiniciar superadmin",
  cmd_restablecer_superadmin: "Comando: restablecer superadmin",
  cmd_eliminar_superadmin: "Comando: eliminar superadmin",
  cmd_optimizar_fotos: "Comando: optimizar fotos",
  cmd_simular_vencimiento: "Comando: simular vencimiento",
};

// "algo_nuevo" -> "Algo nuevo": respaldo legible para una clave que el panel aún no conoce
const legible = (clave: string) => {
  const texto = clave.replace(/[_:-]+/g, " ").trim();
  return texto ? texto.charAt(0).toUpperCase() + texto.slice(1) : "";
};

// Nombre legible de una acción. Una desconocida se escribe a partir de su clave (nunca "undefined").
export const nombreAccion = (accion: AccionActividad | null | undefined) => {
  if (!accion) return "Acción sin nombre";
  if (Object.hasOwn(ACCIONES, accion)) return ACCIONES[accion];
  if (Object.hasOwn(ACCIONES_COMANDO, accion)) return ACCIONES_COMANDO[accion];
  if (accion.startsWith("cmd_")) return `Comando: ${legible(accion.slice(4)).toLowerCase()}`;
  return legible(accion);
};

// Quién hizo la acción: el correo del superadmin o un actor del sistema ("pasarela:wompi",
// "comando:dev:crear-superadmin", "sistema") escrito en palabras.
export const nombreActor = (actor: string | null | undefined) => {
  if (!actor) return "—";
  if (actor === "sistema") return "Sistema";
  const [tipo, ...resto] = actor.split(":");
  const nombre = resto.join(":");
  if (tipo === "pasarela") return nombre ? `Pasarela de pagos (${legible(nombre)})` : "Pasarela de pagos";
  if (tipo === "comando") return nombre ? `Comando del sistema (${nombre})` : "Comando del sistema";
  return actor;
};

// Filtros de la actividad: las acciones del panel y los comandos del sistema
export const FILTROS_ACCION: { id: AccionActividad | "todas"; label: string }[] = [
  { id: "todas", label: "Todas" },
  ...Object.keys(ACCIONES).map((id) => ({ id, label: ACCIONES[id] })),
  ...Object.keys(ACCIONES_COMANDO).map((id) => ({ id, label: ACCIONES_COMANDO[id] })),
];

export const TIPOS_PQRS: Record<string, string> = {
  peticion: "Petición",
  queja: "Queja",
  reclamo: "Reclamo",
  sugerencia: "Sugerencia",
};

const PERIODOS: Record<string, string> = { mensual: "mensual", anual: "anual" };
const ESTADOS_PQRS_TEXTO: Record<string, string> = {
  recibida: "recibida",
  en_proceso: "en proceso",
  resuelta: "resuelta",
  cerrada: "cerrada",
};

// "$60.000 · plan mensual · 2 profesionales" de un pago (aprobado o manual)
const resumirPago = (d: Record<string, unknown>) => {
  const partes: string[] = [];
  if (typeof d.monto === "number") partes.push(formatearPesos(d.monto));
  if (typeof d.periodo === "string") partes.push(`plan ${PERIODOS[d.periodo] ?? d.periodo}`);
  if (typeof d.profesionales === "number") {
    partes.push(`${d.profesionales} ${d.profesionales === 1 ? "profesional" : "profesionales"}`);
  }
  return partes.join(" · ");
};

// Pago de una activación de plan en una línea: "Transferencia · $60.000 · ref. 123456" o "Cortesía".
// Las activaciones sin método (antes de los pagos manuales) devuelven "".
export const resumirPagoActivacion = (pago: unknown) => {
  if (!pago || typeof pago !== "object") return "";
  const { metodo, monto, referencia } = pago as { metodo?: unknown; monto?: unknown; referencia?: unknown };
  if (typeof metodo !== "string" || !metodo) return "";
  const nombre = METODOS_PAGO[metodo] ?? legible(metodo);
  if (metodo === "cortesia") return nombre;
  return [
    nombre,
    typeof monto === "number" ? formatearPesos(monto) : "",
    typeof referencia === "string" && referencia.trim() ? `ref. ${referencia.trim()}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
};

// Una tarifa creada en una línea: "$39.000 + $27.000 por adicional · 12,5 % anual · mín. $12.000 · máx. 12 · desde 1 ene 2027 · 00:00"
const resumirTarifa = (tarifa: unknown) => {
  if (!tarifa || typeof tarifa !== "object") return "";
  const t = tarifa as Record<string, unknown>;
  const numero = (v: unknown) => (typeof v === "number" ? v : null);
  const primer = numero(t.precioPrimerProfesional);
  const adicional = numero(t.precioProfesionalAdicional);
  const minimo = numero(t.cargoMinimo);
  const maximo = numero(t.maxProfesionales);
  const descuento = numero(t.descuentoAnual);
  return [
    primer !== null ? `${formatearPesos(primer)}${adicional !== null ? ` + ${formatearPesos(adicional)} por adicional` : ""}` : "",
    descuento !== null ? `${textoDescuentoAnual(descuento) ?? "sin descuento"} anual` : "",
    minimo !== null ? `mín. ${formatearPesos(minimo)}` : "",
    maximo !== null ? `máx. ${maximo}` : "",
    typeof t.vigenteDesde === "string" ? `desde ${formatearFecha(t.vigenteDesde, true)}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
};

// Resumen corto del campo `detalle` de una acción (ej. "7 días: hasta 10 nov 2026").
// Una acción sin resumen propio devuelve "" (la tabla muestra "—").
export const resumirDetalle = (accion: AccionActividad, detalle: Record<string, unknown> | null) => {
  if (!detalle) return "";
  switch (accion) {
    case "inicio_sesion":
      return detalle.ip ? `IP ${String(detalle.ip)}` : "";
    case "extender_prueba": {
      if (typeof detalle.dias !== "number") return "";
      const dias = `${detalle.dias} ${detalle.dias === 1 ? "día" : "días"}`;
      return detalle.finNuevo ? `${dias}: hasta ${formatearFecha(String(detalle.finNuevo))}` : dias;
    }
    case "activar_plan": {
      const despues = detalle.despues as { planEquipo?: string; plan?: string; fechaFin?: string } | undefined;
      const pago = resumirPagoActivacion(detalle.pago);
      return [
        pago,
        despues?.planEquipo ? legible(despues.planEquipo) : "",
        despues?.plan ? `plan ${PERIODOS[despues.plan] ?? despues.plan}` : "",
        despues?.fechaFin ? `hasta ${formatearFecha(despues.fechaFin)}` : "",
      ]
        .filter(Boolean)
        .join(" · ");
    }
    case "resincronizar_pago":
    case "error_pasarela": {
      const resultado = typeof detalle.resultado === "string" ? detalle.resultado : "";
      return resultado ? `Resultado: ${RESULTADOS_RESINCRONIZAR[resultado] ?? legible(resultado).toLowerCase()}` : "";
    }
    case "responder_pqrs":
      return typeof detalle.estadoNuevo === "string"
        ? `Estado: ${ESTADOS_PQRS_TEXTO[detalle.estadoNuevo] ?? detalle.estadoNuevo}`
        : "";
    case "pago_aprobado":
    case "aprobar_pago_manual":
    case "rechazar_pago_manual":
      return resumirPago(detalle);
    case "editar_categoria": {
      const antes = detalle.antes as { nombre?: string; activa?: boolean } | undefined;
      const despues = detalle.despues as { nombre?: string; activa?: boolean } | undefined;
      if (!antes || !despues) return "";
      const cambios: string[] = [];
      if (antes.nombre !== despues.nombre && despues.nombre) cambios.push(`Nombre: ${despues.nombre}`);
      if (antes.activa !== despues.activa) cambios.push(despues.activa ? "Reactivada" : "Desactivada");
      return cambios.join(" · ");
    }
    case "crear_tarifa":
      return resumirTarifa(detalle.tarifa);
    case "cmd_crear_superadmin":
    case "cmd_reiniciar_superadmin":
    case "cmd_restablecer_superadmin":
    case "cmd_eliminar_superadmin":
      return typeof detalle.correo === "string" ? `Cuenta: ${detalle.correo}` : "";
    case "cmd_optimizar_fotos":
      return typeof detalle.convertidas === "number" ? `${detalle.convertidas} fotos optimizadas` : "";
    default:
      return "";
  }
};
