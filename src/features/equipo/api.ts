import { request } from "../../services/api/http";
import { Barbero, RolEquipo } from "../../types";
import { FotoElegida, formularioFoto } from "../../utils/imagenes";
import { EstadoMiembro, PagoPendiente, separarEquipo } from "./pendientes";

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
  // activo | pendiente_pago (espera que se apruebe el pago de su cargo); sin estado cuenta como activo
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

// Activos y, aparte, los pendientes de pago (el backend los manda al final)
export const listarEquipo = async (token: string, signal?: AbortSignal) => {
  const { activos, pendientes } = separarEquipo(
    await request<Profesional[]>("/api/v1/equipo", { token, signal }),
  );
  return {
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

// Pagar (o reintentar) el cargo de un pendiente: devuelve la orden con urlPago.
// 404 si ya no tiene pago pendiente; 409 si el pago ya se aprobó.
export const pagarCargoProfesional = (token: string, id: string) =>
  request<{ mensaje: string; pago: PagoPendiente & { urlPago: string } }>(`${ruta(id)}/pago`, {
    method: "POST",
    token,
  });

// Cancelar la invitación de un pendiente (libera su usuario y su lugar). 404 y 409 como en pagar.
export const cancelarInvitacion = (token: string, id: string) =>
  request<{ mensaje: string }>(`${ruta(id)}/invitacion`, { method: "DELETE", token });

export const actualizarProfesional = async (
  token: string,
  id: string,
  datos: Partial<DatosProfesional>,
) => aBarbero(await request<Profesional>(ruta(id), { method: "PATCH", body: datos, token }));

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
};

type RespuestaYoAtiendo = Omit<EstadoYoAtiendo, "perfil"> & { perfil: Profesional | null; mensaje?: string };

const aEstado = (r: RespuestaYoAtiendo): EstadoYoAtiendo => ({
  atiendeClientes: r.atiendeClientes,
  barberoId: r.barberoId,
  perfil: r.perfil ? aBarbero(r.perfil) : null,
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
