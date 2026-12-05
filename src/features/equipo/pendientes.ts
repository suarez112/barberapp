// Profesionales pendientes de pago: textos y decisiones de la lista de Equipo y del regreso de la pasarela.
// Módulo puro (sin React ni red) para probarlo con node --test.

export type EstadoPagoPendiente = "pendiente" | "rechazada" | "anulada";

// Orden del cargo que activa al profesional (GET /equipo la trae sin urlPago)
export type PagoPendiente = {
  referencia: string;
  monto: number;
  moneda: string;
  estado: EstadoPagoPendiente;
  urlPago?: string;
};

export type EstadoMiembro = "activo" | "pendiente_pago";

// Lo mínimo de cada integrante de GET /equipo que hace falta para separar activos y pendientes
type ConEstado = { estado?: EstadoMiembro; pago?: PagoPendiente | null };

// Separa la respuesta de GET /equipo: los pendientes no entran a la agenda ni a nada que se elija
export const separarEquipo = <T extends ConEstado>(lista: T[]) => {
  const activos: T[] = [];
  const pendientes: (T & { pago: PagoPendiente })[] = [];
  for (const m of lista) {
    if (m.estado === "pendiente_pago" && m.pago) pendientes.push(m as T & { pago: PagoPendiente });
    else activos.push(m);
  }
  return { activos, pendientes };
};

const pesos = (n: number) => `$${Math.round(n).toLocaleString("es-CO")}`;

// Etiqueta del pendiente. En el celular la app no habla de dinero: solo dice que falta activarlo.
export const etiquetaPendiente = (pago: PagoPendiente, pagosEnApp: boolean) => {
  if (!pagosEnApp) return "Pendiente de activación";
  if (pago.estado === "rechazada") return "Pago rechazado";
  if (pago.estado === "anulada") return "Pago anulado";
  return "Pendiente de pago";
};

// Si la etiqueta se muestra como problema (rojo) o como espera (naranja)
export const pagoFallido = (pago: PagoPendiente) => pago.estado !== "pendiente";

export const textoMontoPendiente = (pago: PagoPendiente) => `Cargo: ${pesos(pago.monto)} ${pago.moneda}`;

// Botón del pago: una orden pendiente se paga; una rechazada o anulada se reintenta (el backend crea otra igual)
export const tituloBotonPago = (pago: PagoPendiente) => (pagoFallido(pago) ? "REINTENTAR" : "PAGAR");

// Solo se sigue a la pasarela por https: otra dirección no se abre
export const esUrlPagoSegura = (url: unknown): url is string => typeof url === "string" && url.startsWith("https://");

// Se agrega al aviso antes de crear a alguien que suma al cobro. p es proximoProfesional de /funciones:
// null si no se sabe el cargo; cargoHoy null si hoy no se cobra nada (entonces queda activo de una vez).
export const avisoActivacion = (nombre: string, p: { cargoHoy: number | null } | null | undefined) => {
  if (!p) return `Si hay un cobro ahora, ${nombre} quedará activo cuando se confirme el pago.`;
  if (p.cargoHoy === null) return "";
  return `${nombre} quedará activo cuando se confirme el pago. Mientras tanto no podrá entrar a la app ni recibir citas.`;
};

// ¿El cargo se cobra ahora? Con eso el botón de la confirmación dice que sigue el pago
export const seCobraAlCrear = (p: { cargoHoy: number | null } | null | undefined) => !!p && p.cargoHoy !== null;

export type EstadoResultado = "aprobado" | "pendiente" | "rechazado";

// Textos de la pantalla de resultado cuando el pago era el cargo de un profesional (no el plan)
export const resultadoCargo = (estado: EstadoResultado, nombre: string) => {
  switch (estado) {
    case "aprobado":
      return { titulo: "¡Pago aprobado!", mensaje: `${nombre} ya está activo en tu equipo.` };
    case "pendiente":
      return {
        titulo: "Pago pendiente",
        mensaje: `${nombre} quedará activo cuando Wompi confirme el pago.`,
      };
    default:
      return {
        titulo: "Pago rechazado",
        mensaje: `No se cobró nada. ${nombre} sigue pendiente de pago: en Equipo puedes reintentar el pago o cancelar la invitación.`,
      };
  }
};

// Clave con la que se recuerda, antes de ir a la pasarela, que una referencia es el cargo de un profesional
export const clavePagoProfesional = (referencia: string) => `pagoProfesional:${referencia}`;
