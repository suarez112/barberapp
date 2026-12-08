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

// atencion_pendiente_pago: ya está en el equipo (entra y administra) y pidió atender clientes, pero eso tiene
// cargo: no atiende hasta que se apruebe el pago. Va con los activos, no con los pendientes.
export type EstadoMiembro = "activo" | "pendiente_pago" | "atencion_pendiente_pago";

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

// Suma los activos de GET /equipo a la lista del negocio: los que ya estaban se reemplazan por su versión
// nueva (p. ej. atiendeClientes al aprobarse el pago) y los de id nuevo se agregan al final
export const fusionarActivos = <T extends { id: string }>(prev: T[], activos: T[]): T[] => {
  if (!activos.length) return prev;
  const porId = new Map(activos.map((a) => [a.id, a]));
  const actualizados = prev.map((b) => porId.get(b.id) ?? b);
  const nuevos = activos.filter((a) => !prev.some((b) => b.id === a.id));
  return [...actualizados, ...nuevos];
};

// Orden de pago de quien tiene la atención pendiente (null si no la tiene)
export const pagoDeAtencion = (m: ConEstado): PagoPendiente | null =>
  m.estado === "atencion_pendiente_pago" && m.pago ? m.pago : null;

// Órdenes de las atenciones pendientes de una respuesta de GET /equipo, por id del integrante
export const atencionesDe = <T extends ConEstado & { id: string }>(lista: T[]) => {
  const mapa: Record<string, PagoPendiente> = {};
  for (const m of lista) {
    const pago = pagoDeAtencion(m);
    if (pago) mapa[m.id] = pago;
  }
  return mapa;
};

const pesos = (n: number) => `$${Math.round(n).toLocaleString("es-CO")}`;

// Etiqueta del pendiente. En el celular la app no habla de dinero: solo dice que falta activarlo.
export const etiquetaPendiente = (pago: PagoPendiente, pagosEnApp: boolean) => {
  if (!pagosEnApp) return "Pendiente de activación";
  if (pago.estado === "rechazada") return "Pago rechazado";
  if (pago.estado === "anulada") return "Pago anulado";
  return "Pendiente de pago";
};

// Etiqueta de quien está en el equipo y espera el pago para atender clientes. En el celular, sin dinero.
export const etiquetaAtencion = (pago: PagoPendiente, pagosEnApp: boolean) => {
  if (!pagosEnApp) return "Pendiente de activación";
  if (pago.estado === "rechazada") return "Pago rechazado";
  if (pago.estado === "anulada") return "Pago anulado";
  return "Atención pendiente de pago";
};

// Se agrega al aviso antes de que alguien que ya está en el equipo empiece a atender clientes.
// sujeto: el nombre, o "Tú" para la cuenta de administración.
export const avisoAtencion = (sujeto: string, p: { cargoHoy: number | null } | null | undefined) => {
  const tu = sujeto === "Tú";
  const empezara = tu ? "empezarás" : `${sujeto} empezará`;
  if (!p) return `Si hay un cobro ahora, ${empezara} a atender clientes cuando se confirme el pago.`;
  if (p.cargoHoy === null) return "";
  return `${tu ? "Empezarás" : `${sujeto} empezará`} a atender clientes cuando se confirme el pago. Mientras tanto ${
    tu ? "sigues" : "sigue"
  } en el equipo sin recibir citas.`;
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

// Qué cargo se pagó: un profesional nuevo, la atención de alguien del equipo o, sin saberlo, un cargo de profesional
export type TipoCargo = "profesional" | "atencion" | "cargo";
export type MarcaPago = { tipo: TipoCargo; nombre: string | null };

// Valor guardado en el navegador antes de ir a la pasarela. Las marcas viejas eran solo el nombre del profesional.
export const escribirMarca = (tipo: Exclude<TipoCargo, "cargo">, nombre: string) => JSON.stringify({ tipo, nombre });

export const leerMarca = (valor: string | null | undefined): MarcaPago | null => {
  if (!valor) return null;
  if (!valor.startsWith("{")) return { tipo: "profesional", nombre: valor };
  try {
    const m = JSON.parse(valor) as { tipo?: unknown; nombre?: unknown };
    const nombre = typeof m.nombre === "string" && m.nombre ? m.nombre : null;
    return { tipo: m.tipo === "atencion" ? "atencion" : "profesional", nombre };
  } catch {
    return null;
  }
};

// Qué resultado mostrar en /pagar/<referencia>. Manda el tipo del estado público de la orden; la marca del
// navegador solo da el nombre o, si el backend aún no trae el tipo, decide ella. null: resultado del plan.
export const elegirResultado = (
  tipoServidor: string | undefined,
  marca: MarcaPago | null,
): MarcaPago | null => {
  if (tipoServidor === "plan") return null;
  if (tipoServidor === "cargo_profesional") return marca ?? { tipo: "cargo", nombre: null };
  return marca;
};

// Textos del resultado cuando el pago era la atención de alguien que ya está en el equipo
export const resultadoAtencion = (estado: EstadoResultado, nombre: string) => {
  switch (estado) {
    case "aprobado":
      return { titulo: "¡Pago aprobado!", mensaje: `${nombre} ya atiende clientes.` };
    case "pendiente":
      return {
        titulo: "Pago pendiente",
        mensaje: `${nombre} empezará a atender clientes cuando Wompi confirme el pago.`,
      };
    default:
      return {
        titulo: "Pago rechazado",
        mensaje: `No se cobró nada. ${nombre} sigue en el equipo sin atender clientes: en Equipo puedes reintentar el pago o cancelarlo.`,
      };
  }
};

// Textos del resultado de un cargo de profesional cuando no se sabe de quién ni de qué tipo (otro navegador)
const resultadoCargoGeneral = (estado: EstadoResultado) => {
  switch (estado) {
    case "aprobado":
      return { titulo: "¡Pago aprobado!", mensaje: "El profesional ya puede atender clientes." };
    case "pendiente":
      return {
        titulo: "Pago pendiente",
        mensaje: "El profesional empezará a atender clientes cuando Wompi confirme el pago.",
      };
    default:
      return {
        titulo: "Pago rechazado",
        mensaje: "No se cobró nada. En Equipo puedes reintentar el pago o cancelarlo.",
      };
  }
};

export const textosResultado = (estado: EstadoResultado, marca: MarcaPago) => {
  if (!marca.nombre || marca.tipo === "cargo") return resultadoCargoGeneral(estado);
  return marca.tipo === "atencion" ? resultadoAtencion(estado, marca.nombre) : resultadoCargo(estado, marca.nombre);
};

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
