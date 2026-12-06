import { request } from "../../services/api/http";
import { Barbero, RolEquipo } from "../../types";
import { FotoElegida, formularioFoto } from "../../utils/imagenes";
import { atencionesDe, EstadoMiembro, PagoPendiente, pagoDeAtencion, separarEquipo } from "./pendientes";

// Forma que devuelve /api/v1/equipo
type Profesional = {
  id: string;
  nombre: string;
  // null: el perfil de la administradora entra con su cuenta de siempre
  usuario: string | null;
  rol: RolEquipo;
  esAdmin: boolean;
  atiendeClientes: boolean;
  especialidad: string | null;
  porcentajeGanancia: number;
  foto: string | null;
  // activo | pendiente_pago (espera que se apruebe el pago de su cargo) | atencion_pendiente_pago (está en el
  // equipo y espera ese pago para atender clientes); sin estado cuenta como activo
  estado?: EstadoMiembro;
  pago?: PagoPendiente | null;
};

export type DatosProfesional = {
  nombre: string;
  usuario: string;
  clave?: string; // obligatoria al crear; al editar, solo si se cambia
  // El plan Emprendedor no incluye roles ni comisiones: el backend rechazaría esos campos
  rol?: RolEquipo;
  atiendeClientes: boolean;
  especialidad: string | null;
  porcentajeGanancia?: number;
};

const aBarbero = ({ estado: _estado, pago: _pago, ...p }: Profesional): Barbero => ({
  ...p,
  usuario: p.usuario ?? "",
  especialidad: p.especialidad ?? "",
  foto: p.foto ?? undefined,
});

// Integrante que espera el pago de su cargo: no entra a la agenda ni se edita
export type ProfesionalPendiente = Barbero & { pago: PagoPendiente };

const ruta = (id: string) => `/api/v1/equipo/${encodeURIComponent(id)}`;

// Activos, aparte los pendientes de pago (el backend los manda al final) y, por id, la orden de los activos
// con la atención pendiente de pago (GET /equipo la trae sin urlPago)
export const listarEquipo = async (token: string, signal?: AbortSignal) => {
  const lista = await request<Profesional[]>("/api/v1/equipo", { token, signal });
  const { activos, pendientes } = separarEquipo(lista);
  return {
    atenciones: atencionesDe(lista),
    activos: activos.map(aBarbero),
    pendientes: pendientes.map((p): ProfesionalPendiente => ({ ...aBarbero(p), pago: p.pago })),
  };
};

// Con cargo, el integrante queda pendiente de pago y trae su orden con urlPago; sin cargo, activo y pago null
export type ProfesionalCreado =
  | { pendiente: false; profesional: Barbero }
  | { pendiente: true; profesional: ProfesionalPendiente };

export const crearProfesional = async (token: string, datos: DatosProfesional): Promise<ProfesionalCreado> => {
  const creado = await request<Profesional>("/api/v1/equipo", { method: "POST", body: datos, token });
  return creado.estado === "pendiente_pago" && creado.pago
    ? { pendiente: true, profesional: { ...aBarbero(creado), pago: creado.pago } }
    : { pendiente: false, profesional: aBarbero(creado) };
};

// Pagar (o reintentar) el cargo de un pendiente o de una atención pendiente: devuelve la orden con urlPago.
// 404 si ya no tiene pago pendiente; 409 si el pago ya se aprobó.
export const pagarCargoProfesional = (token: string, id: string) =>
  request<{ mensaje: string; pago: PagoPendiente & { urlPago: string } }>(`${ruta(id)}/pago`, {
    method: "POST",
    token,
  });

// Cancelar la invitación de un pendiente (libera su usuario y su lugar) o el pago de una atención pendiente
// (sigue en el equipo sin atender clientes). 404 y 409 como en pagar.
export const cancelarInvitacion = (token: string, id: string) =>
  request<{ mensaje: string }>(`${ruta(id)}/invitacion`, { method: "DELETE", token });

// pago: la orden de su atención pendiente (con urlPago si acaba de pedir atender clientes y eso tiene cargo);
// null si no la tiene
export const actualizarProfesional = async (
  token: string,
  id: string,
  datos: Partial<DatosProfesional>,
) => {
  const r = await request<Profesional>(ruta(id), { method: "PATCH", body: datos, token });
  return { profesional: aBarbero(r), pago: pagoDeAtencion(r) };
};

export const eliminarProfesional = (token: string, id: string) =>
  request<{ mensaje: string }>(ruta(id), { method: "DELETE", token });

export const subirFotoProfesional = (token: string, id: string, foto: FotoElegida) =>
  request<{ mensaje: string; foto: string }>(`${ruta(id)}/foto`, {
    method: "PUT",
    body: formularioFoto(foto),
    token,
  });

// "Yo también atiendo clientes": solo la cuenta de la administradora (la de correo)
export type EstadoYoAtiendo = {
  atiendeClientes: boolean;
  // Su perfil como profesional (null si nunca lo activó)
  barberoId: string | null;
  perfil: Barbero | null;
  // Orden de su atención pendiente de pago (con urlPago solo al pedir atender); null si no la tiene
  pago: PagoPendiente | null;
};

type RespuestaYoAtiendo = Omit<EstadoYoAtiendo, "perfil" | "pago"> & { perfil: Profesional | null; mensaje?: string };

const aEstado = (r: RespuestaYoAtiendo): EstadoYoAtiendo => ({
  atiendeClientes: r.atiendeClientes,
  barberoId: r.barberoId,
  perfil: r.perfil ? aBarbero(r.perfil) : null,
  pago: r.perfil ? pagoDeAtencion(r.perfil) : null,
});

export const obtenerYoAtiendo = async (token: string, signal?: AbortSignal) =>
  aEstado(await request<RespuestaYoAtiendo>("/api/v1/equipo/yo-atiendo", { token, signal }));

export const cambiarYoAtiendo = async (token: string, atiende: boolean) =>
  aEstado(
    await request<RespuestaYoAtiendo>("/api/v1/equipo/yo-atiendo", {
      method: "PUT",
      body: { atiende },
      token,
    }),
  );

// ¿Los empleados ven el teléfono de los clientes? Solo administradores; apagado por defecto
type PrivacidadClientes = { empleadosVenTelefono: boolean; mensaje?: string };

export const obtenerPrivacidadClientes = (token: string, signal?: AbortSignal) =>
  request<PrivacidadClientes>("/api/v1/admin/empresa/privacidad-clientes", { token, signal });

export const cambiarPrivacidadClientes = (token: string, empleadosVenTelefono: boolean) =>
  request<PrivacidadClientes>("/api/v1/admin/empresa/privacidad-clientes", {
    method: "PUT",
    body: { empleadosVenTelefono },
    token,
  });
