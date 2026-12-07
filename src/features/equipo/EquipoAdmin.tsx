import { FocoErrorProvider, useFocoError } from "@/hooks/useFocoError";
import FotoBarbero from "@/components/FotoBarbero";
import Cuadricula from "@/components/layout/Cuadricula";
import Boton from "@/components/ui/Boton";
import BotonesFormulario from "@/components/ui/BotonesFormulario";
import BotonIcono from "@/components/ui/BotonIcono";
import CampoClave from "@/components/ui/CampoClave";
import CampoTexto from "@/components/ui/CampoTexto";
import Desplegable from "@/components/ui/Desplegable";
import { estilosTexto } from "@/components/ui/estilosTexto";
import IconoEnLinea from "@/components/ui/IconoEnLinea";
import TarjetaFila from "@/components/ui/TarjetaFila";
import TituloSeccion from "@/components/ui/TituloSeccion";
import VentanaFormulario from "@/components/ui/VentanaFormulario";
import { PAGOS_EN_APP } from "@/config/pagos";
import { useFormularioEdicion } from "@/hooks/useFormularioEdicion";
import { describirError, registrarCausa } from "@/services/api/errores";
import { ApiError, esCancelada } from "@/services/api/http";
import { COLORES } from "@/theme/paleta";
import { useAppTheme } from "@/theme/ThemeProvider";
import { Barbero, RolEquipo } from "@/types";
import { claveValida, MENSAJE_CLAVE } from "@/utils/clave";
import { avisar, confirmar } from "@/utils/dialogos";
import { FotoElegida } from "@/utils/imagenes";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { Suscripcion } from "../cuenta/api";
import { useNegocio } from "../negocio/NegocioProvider";
import {
  AVISO_SIN_REEMBOLSO,
  maximoProfesionales,
  textoCargoNuevo,
} from "../planes/cobro";
import FuncionBloqueada from "../planes/FuncionBloqueada";
import { useFunciones } from "../planes/funcionesContexto";
import PlanesModal from "../planes/PlanesModal";
import PanelEsperaPago from "../pagos/PanelEsperaPago";
import { abrirPestanaPago, cerrarPestana, llevarAPasarela } from "../pagos/pestanaPago";
import { useEsperaPago } from "../pagos/useEsperaPago";
import { useSesion } from "../sesion/SesionProvider";
import { useAvisarError } from "../sesion/useAvisarError";
import { Personal } from "../sesion/usePersonal";
import {
  actualizarProfesional,
  cambiarYoAtiendo,
  cancelarInvitacion,
  crearProfesional,
  eliminarProfesional,
  pagarCargoProfesional,
  ProfesionalPendiente,
  subirFotoProfesional,
} from "./api";
import AtencionPendiente from "./AtencionPendiente";
import { reglasNuevoIntegrante, rolYComisionNuevo } from "./reglasNuevoIntegrante";
import {
  avisoActivacion,
  avisoAtencion,
  esUrlPagoSegura,
  PagoPendiente,
  resultadoAtencion,
  resultadoCargo,
  seCobraAlCrear,
} from "./pendientes";
import PrivacidadTelefonos from "./PrivacidadTelefonos";
import { seguirAPasarela, TipoPasarela } from "./retornoPago";
import TarjetaPendiente from "./TarjetaPendiente";
import { usePendientes } from "./usePendientes";
import { useYoAtiendo } from "./useYoAtiendo";
import {
  CampoEquipo,
  campoDelError,
  erroresIntegrante,
  erroresMiPerfil,
  ESPECIALIDAD_MAX,
  NOMBRE_MAX,
  porcentajeDe,
  USUARIO_MAX,
} from "./validacion";

const ROLES = [
  { valor: "admin", etiqueta: "Administrador" },
  { valor: "empleado", etiqueta: "Empleado" },
] as const;

// Cargo de un profesional que se paga en la pasarela: uno nuevo o la atención de alguien del equipo
type CargoEnPago = { id: string; nombre: string; tipo: TipoPasarela; esYo: boolean };

// Textos del panel de espera cuando el pago termina
const textosEspera = (c: CargoEnPago | null) => {
  if (!c) return { aprobado: { titulo: "", mensaje: "" }, rechazado: { titulo: "", mensaje: "" } };
  const nombre = c.esYo ? "Tú" : c.nombre;
  const aprobado =
    c.tipo === "atencion"
      ? c.esYo
        ? { titulo: "¡Pago aprobado!", mensaje: "Ya atiendes clientes." }
        : resultadoAtencion("aprobado", nombre)
      : resultadoCargo("aprobado", nombre);
  const sigue =
    c.tipo === "atencion"
      ? `${c.esYo ? "Sigues" : `${c.nombre} sigue`} en el equipo sin atender clientes`
      : `${c.nombre} sigue pendiente de pago`;
  return {
    aprobado,
    rechazado: { titulo: "Pago rechazado", mensaje: `No se cobró nada. ${sigue}. Puedes reintentar el pago o cancelarlo.` },
  };
};

// Igual que el backend: un empleado atiende clientes por defecto; un administrador no
const atiendePorDefecto = (rol: RolEquipo) => rol === "empleado";

type Campos = {
  nombre: string;
  usuario: string;
  clave: string;
  especialidad: string;
  porcentaje: string;
  rol: RolEquipo;
  atiendeClientes: boolean;
};

const VACIO: Campos = {
  nombre: "",
  usuario: "",
  clave: "",
  especialidad: "",
  porcentaje: "",
  rol: "empleado",
  atiendeClientes: true,
};
const PORCENTAJE_POR_DEFECTO = 50;

const rolDe = (b: Barbero): RolEquipo =>
  b.rol ?? (b.esAdmin ? "admin" : "empleado");

const aCampos = (b: Barbero): Campos => ({
  nombre: b.nombre,
  usuario: b.usuario,
  clave: "",
  especialidad: b.especialidad,
  porcentaje: b.porcentajeGanancia.toString(),
  rol: rolDe(b),
  atiendeClientes: b.atiendeClientes ?? atiendePorDefecto(rolDe(b)),
});

// 409 del backend cuando el negocio ya tiene el máximo de profesionales
const esEquipoLleno = (e: unknown) =>
  e instanceof ApiError &&
  e.status === 409 &&
  /hasta \d+ profesionales/i.test(e.message);

type Props = {
  personal: Personal;
  // Plan y cupo del equipo (null mientras carga)
  suscripcion: Suscripcion | null;
  // Se agregó o retiró a alguien: hay que volver a consultar el cupo
  onEquipoCambiado?: () => void;
};

export default function EquipoAdmin({
  personal,
  suscripcion,
  onEquipoCambiado,
}: Props) {
  const { colors } = useAppTheme();
  const { barberos, setBarberos } = useNegocio();
  const { actualizarBarberoLogueado } = useSesion();
  const avisarError = useAvisarError();
  const { incluida, planes, datos: datosFunciones } = useFunciones();
  // Roles y comisiones son del plan Equipo en adelante; sin ellas esos campos no se envían
  const puedeRoles = incluida("roles");
  const puedeComisiones = incluida("comisiones");
  const {
    abierto,
    alternar,
    enEdicion,
    campos,
    cambiar,
    errores,
    setErrores,
    editar,
    reiniciar,
  } = useFormularioEdicion(VACIO, aCampos);
  const [foco] = useFocoError();
  const [verPlanes, setVerPlanes] = useState(false);
  const [guardando, setGuardando] = useState(false);
  // Evita dos guardados seguidos (dos toques rápidos llegan antes de que cambie el estado)
  const guardandoRef = useRef(false);
  const token = personal.token;
  const soyYo = (id: string) => personal.barbero?.id === id;

  // Cuenta de administración (la de correo): es la primera fila de la lista. Su perfil de
  // profesional solo existe si alguna vez activó "Yo también atiendo clientes".
  const cuentaAdmin = !!personal.esCuentaAdmin;
  const yo = useYoAtiendo(token, cuentaAdmin);
  const [editandoMiPerfil, setEditandoMiPerfil] = useState(false);
  // Integrante nuevo: rol y comisión salen del nivel que tendría el negocio con él (cambian al mover "Atiende
  // clientes"). Al editar y en "Mi perfil" se valida contra el nivel actual, como siempre.
  const esNuevo = !enEdicion && !editandoMiPerfil;
  const reglasNuevo = reglasNuevoIntegrante(
    datosFunciones
      ? { nivelId: datosFunciones.nivel?.id, cobrados: datosFunciones.profesionales?.cobrados }
      : null,
    campos.atiendeClientes,
    { roles: puedeRoles, comisiones: puedeComisiones },
  );
  const mostrarRol = esNuevo ? reglasNuevo.puedeAdmin : puedeRoles;
  const mostrarComision = esNuevo ? reglasNuevo.puedeComision : puedeComisiones;
  const miPerfilId = yo.estado?.barberoId ?? null;
  const miPerfil = miPerfilId
    ? (barberos.find((b) => b.id === miPerfilId) ?? yo.estado?.perfil ?? null)
    : null;
  const atiendoYo = yo.estado?.atiendeClientes ?? false;
  // Pendientes de pago (aparte de los barberos: no se editan ni se eligen en la agenda). Si un pago se aprobó
  // mientras tanto, el integrante llega como activo y se suma a la lista del negocio.
  const equipo = usePendientes(token, (activos) =>
    setBarberos((prev) => {
      const nuevos = activos.filter((a) => !prev.some((b) => b.id === a.id));
      return nuevos.length ? [...prev, ...nuevos] : prev;
    }),
  );
  // Integrante pendiente con una acción en curso (pagar o cancelar)
  const [ocupadoId, setOcupadoId] = useState<string | null>(null);
  // Cargo que se está pagando en otra pestaña: esta espera el resultado. Si se aprueba, el equipo se
  // vuelve a consultar para mostrar a la persona activa o atendiendo clientes.
  const [cargoEnPago, setCargoEnPago] = useState<CargoEnPago | null>(null);
  const espera = useEsperaPago((estado) => {
    equipo.recargar();
    if (cargoEnPago?.esYo) yo.reintentar();
    if (estado === "aprobado") onEquipoCambiado?.();
  });
  // Los demás, con quien usa la app (un integrante administrador) primero
  const otros = barberos
    .filter((b) => b.id !== miPerfilId)
    .sort((a, b) => Number(soyYo(b.id)) - Number(soyYo(a.id)));

  // Cierra la ventana y vacía el formulario
  const cerrar = () => {
    reiniciar();
    setEditandoMiPerfil(false);
  };

  // Agrega o reemplaza al profesional en la lista (agenda y reservas quedan al día)
  const reflejar = (b: Barbero) =>
    setBarberos((prev) =>
      prev.some((x) => x.id === b.id)
        ? prev.map((x) => (x.id === b.id ? b : x))
        : [...prev, b],
    );

  const editarMiPerfil = () => {
    if (!yo.estado) return;
    const base: Barbero = miPerfil ?? {
      id: "",
      nombre: personal.nombre,
      usuario: "",
      esAdmin: true,
      rol: "admin",
      especialidad: "",
      porcentajeGanancia: PORCENTAJE_POR_DEFECTO,
    };
    editar({ ...base, atiendeClientes: atiendoYo });
    setEditandoMiPerfil(true);
  };

  // Reemplaza al integrante en la lista (y en la sesión si es quien está usando la app)
  const reemplazar = (b: Barbero) => {
    setBarberos((prev) => prev.map((x) => (x.id === b.id ? b : x)));
    if (soyYo(b.id)) actualizarBarberoLogueado(b);
  };

  const guardar = async () => {
    if (guardandoRef.current) return;
    guardandoRef.current = true;
    setGuardando(true);
    try {
      await (editandoMiPerfil ? guardarMiPerfil() : validarYGuardar());
    } finally {
      guardandoRef.current = false;
      setGuardando(false);
    }
  };

  const validarYGuardar = async () => {
    const clave = campos.clave.trim();
    const pct = porcentajeDe(campos.porcentaje, PORCENTAJE_POR_DEFECTO);
    const nuevos = erroresIntegrante(campos, {
      enEdicion: !!enEdicion,
      conComision: mostrarComision,
      porcentajePorDefecto: PORCENTAJE_POR_DEFECTO,
      clave: { valida: claveValida, mensaje: MENSAJE_CLAVE },
    });
    setErrores(nuevos);
    if (Object.keys(nuevos).length > 0) {
      foco.enfocarPrimero();
      return;
    }

    // Pestaña de la pasarela abierta al confirmar el cobro; si al final no se usa, se cierra
    let pestana: Window | null = null;
    // Antes de guardar: si suma un profesional al cobro, mostrar cuánto; si lo quita, avisar que no hay reembolso
    const sumaCobro =
      campos.atiendeClientes &&
      (!enEdicion || enEdicion.atiendeClientes === false);
    const restaCobro =
      !campos.atiendeClientes &&
      !!enEdicion &&
      enEdicion.atiendeClientes !== false;
    if (!PAGOS_EN_APP) {
      // En el celular no se habla de cobros
    } else if (sumaCobro) {
      // El backend calcula el cargo (/funciones); sin ese dato no se muestra ningún monto
      const proximo = datosFunciones?.proximoProfesional;
      const cobro = textoCargoNuevo(proximo);
      // Con cargo: al crear, el integrante queda pendiente hasta que se apruebe el pago; al editar, sigue en el
      // equipo y empieza a atender cuando se apruebe
      const activacion = enEdicion
        ? avisoAtencion(campos.nombre.trim(), proximo)
        : avisoActivacion(campos.nombre.trim(), proximo);
      const ok = await confirmar({
        titulo: "Sumar un profesional a tu cobro",
        mensaje: `${campos.nombre.trim()} atenderá clientes y cuenta como un profesional más.
${cobro}${activacion ? `\n${activacion}` : ""}`,
        textoAceptar: seCobraAlCrear(proximo)
          ? "SUMAR Y PAGAR"
          : "SUMAR Y GUARDAR",
      });
      if (!ok) return;
      // Dentro del toque de "SUMAR Y PAGAR": la pestaña de la pasarela se abre ya, en blanco
      if (seCobraAlCrear(proximo)) pestana = abrirPestanaPago();
    } else if (restaCobro) {
      const ok = await confirmar({
        titulo: "Dejar de cobrar a este profesional",
        mensaje: `${campos.nombre.trim()} ya no atenderá clientes.
${AVISO_SIN_REEMBOLSO}`,
        textoAceptar: "DEJAR DE COBRAR",
        destructivo: true,
      });
      if (!ok) return;
    }

    const datos = {
      nombre: campos.nombre.trim(),
      usuario: campos.usuario.trim().toLowerCase(),
      especialidad: campos.especialidad.trim() || null,
      ...(enEdicion
        ? {
            ...(puedeComisiones ? { porcentajeGanancia: pct } : {}),
            // Sin roles no se toca el rol que ya tenían
            ...(puedeRoles ? { rol: campos.rol } : {}),
            atiendeClientes: campos.atiendeClientes,
          }
        : rolYComisionNuevo(reglasNuevo, {
            rol: campos.rol,
            atiendeClientes: campos.atiendeClientes,
            porcentaje: pct,
          })),
      // Al editar, la contraseña vacía deja la actual
      ...(clave ? { clave } : {}),
    };

    try {
      if (enEdicion) {
        const { profesional, pago } = await actualizarProfesional(
          token,
          enEdicion.id,
          datos,
        );
        reemplazar(profesional);
        equipo.cambiarAtencion(profesional.id, pago);
        // Pidió atender clientes y eso tiene cargo: sigue sin atender hasta que se pague
        if (pago && sumaCobro) {
          cerrar();
          seguirConAtencion(profesional.id, profesional.nombre, pago, false, pestana);
          pestana = null;
          return;
        }
        avisar(
          "¡Actualizado!",
          `Los datos de "${datos.nombre}" han sido guardados.`,
          "exito",
        );
      } else {
        const creado = await crearProfesional(token, datos);
        onEquipoCambiado?.();
        if (creado.pendiente) {
          // Con cargo: queda pendiente de pago (fuera de la agenda) y se sigue a la pasarela
          const nuevo = creado.profesional;
          equipo.setPendientes((prev) => [...prev, nuevo]);
          cerrar();
          if (datos.rol === "admin" || "porcentajeGanancia" in datos) {
            avisar("Pendiente de pago", "El rol y la comisión se aplican cuando se apruebe el pago", "aviso");
          }
          irAPagar({ id: nuevo.id, nombre: nuevo.nombre, tipo: "profesional", esYo: false }, nuevo.pago, pestana);
          pestana = null;
          return;
        }
        const nuevo = creado.profesional;
        setBarberos((prev) => [...prev, nuevo]);
        avisar(
          "¡Éxito!",
          `${nuevo.nombre} registrado${mostrarComision ? ` con ${nuevo.porcentajeGanancia}% de ganancia` : ""}. Entra con el usuario "${nuevo.usuario}".`,
          "exito",
        );
      }
      cerrar();
    } catch (e) {
      if (esEquipoLleno(e)) {
        avisarEquipoLleno((e as ApiError).message);
        return;
      }
      if (errorEnSuCampo(e, ["nombre", "usuario", "clave", "especialidad", "porcentaje"])) return;
      avisarErrorPago(e, {
        titulo: "No se pudo guardar",
        tituloConflicto: "Usuario en uso",
      });
    } finally {
      cerrarPestana(pestana);
    }
  };

  // Como avisarError, pero un 503 (pasarela sin configurar) muestra el mensaje del servidor:
  // describirError lo cubre con un texto genérico de 5xx
  const avisarErrorPago = (
    e: unknown,
    opciones: { titulo: string; tituloConflicto?: string },
  ) => {
    if (esCancelada(e)) return;
    if (e instanceof ApiError && e.status === 503 && e.message) {
      registrarCausa(opciones.titulo, e);
      const { titulo } = describirError(e, {
        ...opciones,
        porDefecto: "Intenta de nuevo.",
      });
      avisar(titulo, e.message, "error");
      return;
    }
    avisarError(e, opciones);
  };

  // Sigue a la pasarela con la orden del cargo (de un profesional nuevo o de la atención de alguien del equipo).
  // En la web se abre en otra pestaña (pestana, abierta en blanco dentro del toque) y esta espera el resultado
  // sin perder la sesión. Si el navegador bloqueó la pestaña, se va en esta misma: al volver,
  // /pagar/<referencia> muestra el resultado y pide iniciar sesión. En el celular no se paga: queda pendiente
  // hasta que se pague desde la web.
  const irAPagar = (
    cargo: CargoEnPago,
    pago: { referencia: string; urlPago?: string },
    pestana: Window | null,
  ) => {
    const { nombre } = cargo;
    const atencion = cargo.tipo === "atencion";
    if (!PAGOS_EN_APP) {
      cerrarPestana(pestana);
      avisar(
        "Pendiente de activación",
        atencion
          ? `${nombre} empezará a atender clientes cuando se complete su activación desde la versión web.`
          : `${nombre} quedará activo cuando se complete su activación desde la versión web.`,
        "aviso",
      );
      return;
    }
    if (esUrlPagoSegura(pago.urlPago) && pestana && llevarAPasarela(pestana, pago.urlPago)) {
      setCargoEnPago(cargo);
      espera.iniciar(pago.referencia);
      return;
    }
    cerrarPestana(pestana);
    if (!seguirAPasarela(pago.referencia, pago.urlPago, cargo.tipo, nombre)) {
      avisar(
        "No se pudo iniciar el pago",
        `La dirección de la pasarela de pago no es segura. No se cobró nada. ${
          atencion
            ? `${nombre} sigue sin atender clientes`
            : `${nombre} quedó pendiente de pago`
        }: puedes pagar desde la lista del equipo más tarde.`,
        "error",
      );
    }
  };

  // Después de pedir atender clientes con cargo: a la pasarela si la orden está para pagar; si no (p. ej. su
  // pago anterior fue rechazado), se avisa que siga desde la lista del equipo
  const seguirConAtencion = (
    id: string,
    nombre: string,
    pago: PagoPendiente,
    esYo: boolean,
    pestana: Window | null,
  ) => {
    if (pago.urlPago || !PAGOS_EN_APP) {
      irAPagar({ id, nombre, tipo: "atencion", esYo }, pago, pestana);
      return;
    }
    cerrarPestana(pestana);
    avisar(
      "Atención pendiente de pago",
      `${esYo ? "Sigues" : `${nombre} sigue`} sin atender clientes: en la lista del equipo puedes pagar o cancelar el cargo.`,
      "aviso",
    );
  };

  // Pagar o reintentar el cargo de un pendiente o de alguien del equipo que pidió atender clientes. 404 (ya no
  // tiene pago pendiente) y 409 (ya se aprobó) traen su motivo; se vuelve a consultar para mostrar el estado
  // real. La pestaña de la pasarela se abre antes de esperar al backend, dentro del toque.
  const pagarCargo = async (cargo: CargoEnPago) => {
    if (ocupadoId) return;
    const pestana = PAGOS_EN_APP ? abrirPestanaPago() : null;
    setOcupadoId(cargo.id);
    try {
      const { pago } = await pagarCargoProfesional(token, cargo.id);
      irAPagar(cargo, pago, pestana);
    } catch (e) {
      cerrarPestana(pestana);
      avisarErrorPago(e, {
        titulo: "No se pudo iniciar el pago",
        tituloConflicto: "Pago ya aprobado",
      });
      if (e instanceof ApiError && (e.status === 404 || e.status === 409)) {
        equipo.recargar();
        if (cargo.esYo) yo.reintentar();
      }
    } finally {
      setOcupadoId(null);
    }
  };

  const pagarAtencion = (id: string, nombre: string, esYo: boolean) =>
    pagarCargo({ id, nombre, tipo: "atencion", esYo });

  // Cancela el pago pendiente: sigue en el equipo sin atender clientes
  const cancelarAtencion = async (id: string, nombre: string, esYo: boolean) => {
    if (ocupadoId) return;
    const ok = await confirmar({
      titulo: "Cancelar el pago",
      mensaje: `¿Deseas cancelar el pago para que ${
        esYo ? "atiendas" : `${nombre} atienda`
      } clientes? ${esYo ? "Seguirás" : "Seguirá"} en el equipo sin atender clientes.${
        PAGOS_EN_APP
          ? "\nSi ya pagaste y el pago está en proceso, espera a que se confirme antes de cancelar."
          : ""
      }`,
      textoAceptar: "CANCELAR PAGO",
      textoCancelar: "VOLVER",
      destructivo: true,
    });
    if (!ok) return;
    setOcupadoId(id);
    try {
      await cancelarInvitacion(token, id);
      equipo.cambiarAtencion(id, null);
      // El backend puede desactivar el perfil de "Yo también atiendo": se consulta de nuevo
      if (esYo) yo.reintentar();
      onEquipoCambiado?.();
      avisar(
        "Pago cancelado",
        `${esYo ? "Sigues" : `${nombre} sigue`} en el equipo sin atender clientes.`,
        "exito",
      );
    } catch (e) {
      avisarError(e, {
        titulo: "No se pudo cancelar",
        tituloConflicto: "Ya atiende clientes",
      });
      if (e instanceof ApiError && (e.status === 404 || e.status === 409)) {
        equipo.recargar();
        if (esYo) yo.reintentar();
      }
    } finally {
      setOcupadoId(null);
    }
  };

  const pagarPendiente = (p: ProfesionalPendiente) =>
    pagarCargo({ id: p.id, nombre: p.nombre, tipo: "profesional", esYo: false });

  const cancelarPendiente = async (p: ProfesionalPendiente) => {
    if (ocupadoId) return;
    const ok = await confirmar({
      titulo: "Cancelar invitación",
      mensaje: `¿Deseas cancelar la invitación de ${p.nombre}? No se activará y su usuario "${p.usuario}" quedará libre.${
        PAGOS_EN_APP
          ? "\nSi ya pagaste y el pago está en proceso, espera a que se confirme antes de cancelar."
          : ""
      }`,
      textoAceptar: "CANCELAR INVITACIÓN",
      textoCancelar: "VOLVER",
      destructivo: true,
    });
    if (!ok) return;
    setOcupadoId(p.id);
    try {
      await cancelarInvitacion(token, p.id);
      equipo.setPendientes((prev) => prev.filter((x) => x.id !== p.id));
      onEquipoCambiado?.();
      avisar(
        "Invitación cancelada",
        `${p.nombre} ya no está en el equipo y su usuario quedó libre.`,
        "exito",
      );
    } catch (e) {
      avisarError(e, {
        titulo: "No se pudo cancelar",
        tituloConflicto: "Ya está activo",
      });
      if (e instanceof ApiError && (e.status === 404 || e.status === 409)) {
        equipo.recargar();
      }
    } finally {
      setOcupadoId(null);
    }
  };

  // Perfil de la cuenta de administración: el interruptor va por /equipo/yo-atiendo (el backend
  // ajusta el cobro) y nombre, especialidad y comisión por PATCH /equipo/:id
  const guardarMiPerfil = async () => {
    const conPerfil = !!miPerfil || campos.atiendeClientes;
    const pct = porcentajeDe(campos.porcentaje, PORCENTAJE_POR_DEFECTO);
    const nuevos = conPerfil
      ? erroresMiPerfil(campos, {
          conComision: puedeComisiones,
          porcentajePorDefecto: PORCENTAJE_POR_DEFECTO,
        })
      : {};
    setErrores(nuevos);
    if (Object.keys(nuevos).length > 0) {
      foco.enfocarPrimero();
      return;
    }

    const cambiaAtiende = campos.atiendeClientes !== atiendoYo;
    // Pestaña de la pasarela abierta al confirmar el cobro; si al final no se usa, se cierra
    let pestana: Window | null = null;
    if (cambiaAtiende && !campos.atiendeClientes) {
      const ok = await confirmar({
        titulo: "Dejar de atender clientes",
        mensaje:
          `Dejarás de aparecer al reservar y de recibir citas nuevas. Tus citas actuales se conservan.
${PAGOS_EN_APP ? AVISO_SIN_REEMBOLSO : ""}`.trim(),
        textoAceptar: "DEJAR DE ATENDER",
        destructivo: true,
      });
      if (!ok) return;
    } else if (cambiaAtiende && PAGOS_EN_APP) {
      // El backend calcula el cargo (/funciones); sin ese dato no se muestra ningún monto
      const proximo = datosFunciones?.proximoProfesional;
      const cobro = textoCargoNuevo(proximo);
      // Con cargo, empieza a atender cuando se apruebe el pago
      const atencion = avisoAtencion("Tú", proximo);
      const ok = await confirmar({
        titulo: "Sumar un profesional a tu cobro",
        mensaje: `Atender clientes tú también cuenta como un profesional más.
${cobro}${atencion ? `\n${atencion}` : ""}`,
        textoAceptar: seCobraAlCrear(proximo)
          ? "SUMAR Y PAGAR"
          : "SUMAR Y GUARDAR",
      });
      if (!ok) return;
      // Dentro del toque de "SUMAR Y PAGAR": la pestaña de la pasarela se abre ya, en blanco
      if (seCobraAlCrear(proximo)) pestana = abrirPestanaPago();
    }

    try {
      let perfil = miPerfil;
      // Orden de la atención pendiente si pidió atender y eso tiene cargo
      let pagoAtencion: PagoPendiente | null = null;
      if (cambiaAtiende) {
        const estado = await cambiarYoAtiendo(token, campos.atiendeClientes);
        yo.setEstado(estado);
        perfil = estado.perfil;
        if (campos.atiendeClientes) pagoAtencion = estado.pago;
        if (perfil) reflejar(perfil);
        onEquipoCambiado?.();
      }
      if (perfil) {
        const especialidad = campos.especialidad.trim();
        const datos = {
          ...(campos.nombre.trim() !== perfil.nombre
            ? { nombre: campos.nombre.trim() }
            : {}),
          ...(especialidad !== (perfil.especialidad ?? "")
            ? { especialidad: especialidad || null }
            : {}),
          ...(puedeComisiones && pct !== perfil.porcentajeGanancia
            ? { porcentajeGanancia: pct }
            : {}),
        };
        if (Object.keys(datos).length > 0) {
          const { profesional: actualizado } = await actualizarProfesional(
            token,
            perfil.id,
            datos,
          );
          reflejar(actualizado);
          yo.setEstado((e) => (e ? { ...e, perfil: actualizado } : e));
        }
      }
      if (pagoAtencion && perfil) {
        cerrar();
        seguirConAtencion(perfil.id, perfil.nombre, pagoAtencion, true, pestana);
        pestana = null;
        return;
      }
      avisar(
        "¡Actualizado!",
        !cambiaAtiende
          ? "Tus datos quedaron guardados."
          : campos.atiendeClientes
            ? "Ahora también atiendes clientes."
            : "Dejaste de recibir reservas nuevas. Tus citas se conservan.",
        "exito",
      );
      cerrar();
    } catch (e) {
      if (esEquipoLleno(e)) {
        avisarEquipoLleno((e as ApiError).message);
        return;
      }
      if (errorEnSuCampo(e, ["nombre", "especialidad", "porcentaje"])) return;
      avisarError(e, {
        titulo: "No se pudo guardar",
        tituloConflicto: "No se pudo activar",
      });
    } finally {
      cerrarPestana(pestana);
    }
  };

  // Un 400 de validación del backend va debajo de su campo (con el foco ahí) si se sabe cuál es; si
  // no, false y se muestra la ventana de error
  const errorEnSuCampo = (e: unknown, visibles: CampoEquipo[]) => {
    if (!(e instanceof ApiError) || e.status !== 400 || !e.message) return false;
    const campo = campoDelError(e.message, visibles);
    if (!campo) return false;
    setErrores({ [campo]: e.message });
    foco.enfocarPrimero();
    return true;
  };

  // Mensaje del backend: el negocio ya tiene el máximo de profesionales
  const avisarEquipoLleno = (mensaje: string) => {
    onEquipoCambiado?.();
    avisar("Equipo completo", mensaje, "aviso");
  };

  const eliminar = async (b: Barbero) => {
    const ok = await confirmar({
      titulo: "Confirmar",
      mensaje:
        `¿Deseas retirar a ${b.nombre} del equipo? Ya no podrá iniciar sesión ni recibir reservas.${
          b.atiendeClientes === false
            ? ""
            : `
${PAGOS_EN_APP ? AVISO_SIN_REEMBOLSO : ""}`
        }`.trim(),
      textoAceptar: "RETIRAR",
      destructivo: true,
    });
    if (!ok) return;
    try {
      await eliminarProfesional(token, b.id);
      setBarberos((prev) => prev.filter((x) => x.id !== b.id));
      onEquipoCambiado?.();
      if (enEdicion?.id === b.id) cerrar();
      avisar("Eliminado", `${b.nombre} retirado.`, "exito");
    } catch (e) {
      // 409: tiene citas pendientes
      avisarError(e, {
        titulo: "No se pudo eliminar",
        tituloConflicto: "Tiene citas pendientes",
      });
    }
  };

  const cambiarFoto = async (b: Barbero, foto: FotoElegida) => {
    try {
      const { foto: url } = await subirFotoProfesional(token, b.id, foto);
      const actualizado = { ...b, foto: url };
      if (b.id === miPerfilId) {
        reflejar(actualizado);
        yo.setEstado((e) => (e ? { ...e, perfil: actualizado } : e));
      } else {
        reemplazar(actualizado);
      }
    } catch (e) {
      avisarError(e, { titulo: "No se pudo subir la foto" });
    }
  };

  const lleno = !!suscripcion && suscripcion.cupoDisponible <= 0;
  // Foto del que se edita (la de la lista, que se actualiza al cambiarla)
  const fotoEdicion = enEdicion?.id
    ? (barberos.find((b) => b.id === enEdicion.id) ??
      (editandoMiPerfil ? miPerfil : null))
    : null;

  return (
    <>
      {suscripcion ? (
        <View
          style={[
            styles.cupo,
            {
              backgroundColor: colors.cardBg,
              borderColor: lleno ? colors.avisoTexto : colors.cardBorder,
            },
          ]}
        >
          <Text style={[styles.textoCupo, { color: colors.textPrimary }]}>
            {lleno ? (
              <>
                <IconoEnLinea
                  nombre="warning-outline"
                  color={colors.avisoTexto}
                />{" "}
                Llegaste al máximo:{" "}
              </>
            ) : (
              "Tu equipo: "
            )}
            {suscripcion.profesionalesCobrados} de{" "}
            {maximoProfesionales(planes, suscripcion)} profesionales que atienden
            clientes · nivel {suscripcion.planEquipo.nombre}.
          </Text>
          <Text style={[styles.ayuda, { color: colors.textSecondary }]}>
            {lleno
              ? "Para agregar a alguien más, retira primero a quien ya no trabaje en el negocio."
              : PAGOS_EN_APP
                ? "Cada profesional que atiende clientes suma a tu cobro. Los administradores que no atienden no se cobran."
                : "Solo cuentan los profesionales que atienden clientes."}
          </Text>
          {PAGOS_EN_APP ? (
            <Boton
              titulo="VER PLANES"
              ayuda="Muestra el precio según la cantidad de profesionales"
              variante="secundario"
              onPress={() => setVerPlanes(true)}
              style={styles.botonPlanes}
            />
          ) : null}
        </View>
      ) : null}

      {PAGOS_EN_APP ? (
        <PlanesModal
          visible={verPlanes}
          onCerrar={() => setVerPlanes(false)}
          suscripcion={suscripcion}
        />
      ) : null}

      <Boton
        titulo="REGISTRAR NUEVO INTEGRANTE"
        ayuda="Abre una ventana para agregar a alguien al equipo"
        onPress={alternar}
        style={styles.nuevo}
      />

      {/* Pago en otra pestaña: esta espera el resultado */}
      <PanelEsperaPago
        espera={espera.espera}
        {...textosEspera(cargoEnPago)}
        onVerificar={espera.verificar}
        onCerrar={() => {
          // Si canceló la espera, la lista muestra el estado real del pago
          if (espera.espera?.estado !== "aprobado" && espera.espera?.estado !== "rechazado") equipo.recargar();
          espera.cerrar();
          setCargoEnPago(null);
        }}
        onReintentar={
          cargoEnPago
            ? () => {
                const cargo = cargoEnPago;
                espera.cerrar();
                void pagarCargo(cargo);
              }
            : undefined
        }
      />

      {/* Crear y editar en una ventana: la lista de abajo no se mueve */}
      <FocoErrorProvider valor={foco}>
        <VentanaFormulario
          visible={abierto}
          titulo={
            editandoMiPerfil
              ? "Mi perfil"
              : enEdicion
                ? `Editar a ${enEdicion.nombre}`
                : "Nuevo integrante"
          }
          descripcion={
            editandoMiPerfil
              ? "Tú · Administrador. Tu usuario y tu contraseña son los de tu cuenta."
              : enEdicion
                ? undefined
                : "Entrará a la app con el usuario y la contraseña que le pongas."
          }
          ocupado={guardando}
          onCerrar={cerrar}
        >
          {fotoEdicion ? (
            <View style={styles.fotoEdicion}>
              <FotoBarbero
                nombre={fotoEdicion.nombre}
                foto={fotoEdicion.foto}
                color={colors.primaryText}
                size={88}
                editable
                onCambiar={(foto) => cambiarFoto(fotoEdicion, foto)}
              />
              <Text
                style={[
                  styles.ayuda,
                  styles.flex,
                  { color: colors.textSecondary },
                ]}
              >
                Toca la foto para cambiarla: es la que ven los clientes al
                reservar.
              </Text>
            </View>
          ) : null}

          {editandoMiPerfil ? (
            <View
              style={[
                styles.interruptor,
                {
                  backgroundColor: colors.inputBg,
                  borderColor: colors.cardBorder,
                },
              ]}
            >
              <View style={styles.flex}>
                <Text
                  style={[styles.textoInterruptor, { color: colors.textPrimary }]}
                >
                  Yo también atiendo clientes
                </Text>
                <Text style={[styles.ayuda, { color: colors.textSecondary }]}>
                  {campos.atiendeClientes
                    ? `Apareces al reservar y recibes citas.${PAGOS_EN_APP ? " Cuentas como un profesional en tu cobro." : ""}`
                    : `No apareces al reservar.${PAGOS_EN_APP ? " No cuentas en tu cobro." : ""}`}
                </Text>
              </View>
              <Switch
                accessibilityLabel="Yo también atiendo clientes"
                accessibilityHint="Si está activo, apareces como profesional al reservar y recibes citas"
                value={campos.atiendeClientes}
                onValueChange={cambiar("atiendeClientes")}
                trackColor={{ true: colors.primary, false: colors.inputBorder }}
                thumbColor={COLORES.blanco}
                {...({ activeThumbColor: COLORES.blanco } as any)}
              />
            </View>
          ) : null}

          {editandoMiPerfil && !miPerfil && !campos.atiendeClientes ? (
            <Text style={[styles.ayuda, { color: colors.textSecondary }]}>
              Activa &quot;Yo también atiendo clientes&quot; para tener foto,
              especialidad y comisión.
            </Text>
          ) : (
            <CampoTexto
              etiqueta="Nombre completo"
              obligatorio
              error={errores.nombre}
              ayuda={
                editandoMiPerfil
                  ? "Tu nombre como lo verán los clientes al reservar"
                  : "Nombre del integrante como lo verán los clientes"
              }
              placeholder="ej: Carlos Gómez"
              autoCapitalize="words"
              autoComplete="off"
              maxLength={NOMBRE_MAX}
              value={campos.nombre}
              onChangeText={cambiar("nombre")}
            />
          )}

          {!editandoMiPerfil ? (
            <>
              <CampoTexto
                etiqueta="Usuario para ingresar"
                obligatorio
                error={errores.usuario}
                ayuda="Con este usuario y su contraseña entrará a la app"
                placeholder="ej: carlos.gomez"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="off"
                maxLength={USUARIO_MAX}
                value={campos.usuario}
                onChangeText={cambiar("usuario")}
              />
              <CampoClave
                etiqueta={enEdicion ? "Nueva contraseña" : "Contraseña"}
                obligatorio={!enEdicion}
                error={errores.clave}
                ayuda={
                  enEdicion
                    ? "Déjala vacía para no cambiarla. Mínimo 8 caracteres con mayúscula, minúscula, número y carácter especial"
                    : "Mínimo 8 caracteres con mayúscula, minúscula, número y carácter especial"
                }
                placeholder={
                  enEdicion ? "ej: vacía = no cambiar" : "ej: MiClave#2026"
                }
                autoComplete="off"
                textContentType="newPassword"
                // Al editar, vacía no cambia nada: los requisitos aparecen al escribir
                requisitos={!enEdicion || !!campos.clave}
                value={campos.clave}
                onChangeText={cambiar("clave")}
              />
              {mostrarRol ? (
                <>
                  <Desplegable
                    etiqueta="Rol"
                    ayuda="Administrador maneja todo el negocio; Empleado solo su agenda y su cartera"
                    titulo="Rol"
                    placeholder="Rol"
                    opciones={ROLES}
                    valor={campos.rol}
                    // Nadie se quita a sí mismo el rol de administrador
                    deshabilitado={enEdicion ? soyYo(enEdicion.id) : false}
                    onCambiar={(rol) => {
                      cambiar("rol")(rol);
                      // En un integrante nuevo, el interruptor sigue el valor por defecto del rol
                      if (!enEdicion) {
                        // Un administrador nuevo no atiende por defecto, salvo que sin atender ya no pueda serlo
                        const atiende = atiendePorDefecto(rol);
                        cambiar("atiendeClientes")(
                          rol === "admin" &&
                            !atiende &&
                            !reglasNuevoIntegrante(
                              datosFunciones
                                ? { nivelId: datosFunciones.nivel?.id, cobrados: datosFunciones.profesionales?.cobrados }
                                : null,
                              false,
                              { roles: puedeRoles, comisiones: puedeComisiones },
                            ).puedeAdmin
                            ? true
                            : atiende,
                        );
                      }
                    }}
                  />
                  <Text style={[styles.ayuda, { color: colors.textSecondary }]}>
                    {campos.rol === "admin"
                      ? "Administrador: maneja todo el negocio, igual que la cuenta de la empresa."
                      : "Empleado: solo ve su agenda y su cartera."}
                  </Text>
                </>
              ) : (
                <FuncionBloqueada
                  funcion="roles"
                  nombre="Roles de administrador y empleado"
                  detalle="Mientras tanto, todos los integrantes son empleados."
                  enLinea
                />
              )}
              <View
                style={[
                  styles.interruptor,
                  {
                    backgroundColor: colors.inputBg,
                    borderColor: colors.cardBorder,
                  },
                ]}
              >
                <View style={styles.flex}>
                  <Text
                    style={[
                      styles.textoInterruptor,
                      { color: colors.textPrimary },
                    ]}
                  >
                    Atiende clientes
                  </Text>
                  <Text style={[styles.ayuda, { color: colors.textSecondary }]}>
                    {campos.atiendeClientes
                      ? "Aparece al reservar y recibe citas."
                      : "No aparece al reservar."}
                  </Text>
                </View>
                <Switch
                  accessibilityLabel="Atiende clientes"
                  accessibilityHint="Si está activo, aparece al reservar y recibe citas"
                  value={campos.atiendeClientes}
                  onValueChange={cambiar("atiendeClientes")}
                  trackColor={{ true: colors.primary, false: colors.inputBorder }}
                  thumbColor={COLORES.blanco}
                  {...({ activeThumbColor: COLORES.blanco } as any)}
                />
              </View>
            </>
          ) : null}

          {!editandoMiPerfil || miPerfil || campos.atiendeClientes ? (
            <>
              <CampoTexto
                etiqueta="Especialidad (opcional)"
                error={errores.especialidad}
                ayuda="Lo que mejor hace, se muestra a los clientes"
                placeholder="ej: Colorimetría · Manicure"
                autoCapitalize="sentences"
                maxLength={ESPECIALIDAD_MAX}
                value={campos.especialidad}
                onChangeText={cambiar("especialidad")}
              />
              {mostrarComision ? (
                <CampoTexto
                  etiqueta={editandoMiPerfil ? "Tu comisión (%)" : "Comisión (%)"}
                  error={errores.porcentaje}
                  ayuda={
                    editandoMiPerfil
                      ? "Porcentaje de cada servicio que ganas tú, de 0 a 100. Vacío = 50"
                      : "Porcentaje de cada servicio que gana el integrante, de 0 a 100. Vacío = 50"
                  }
                  placeholder="ej: 50"
                  keyboardType="numeric"
                  maxLength={3}
                  value={campos.porcentaje}
                  onChangeText={cambiar("porcentaje")}
                />
              ) : editandoMiPerfil ? null : (
                // En "Mi perfil" no se muestra: sin comisiones el negocio tiene un solo profesional
                // (tú), y la comisión de uno mismo no aplica
                <FuncionBloqueada
                  funcion="comisiones"
                  nombre="Comisiones y pago a profesionales"
                  detalle="Mientras tanto, la comisión de cada integrante queda en el valor inicial (50 %)."
                  enLinea
                />
              )}
            </>
          ) : null}

          <BotonesFormulario
            tituloGuardar={enEdicion ? "GUARDAR CAMBIOS" : "REGISTRAR INTEGRANTE"}
            ayudaGuardar={
              editandoMiPerfil
                ? "Guarda tu perfil de profesional"
                : enEdicion
                  ? "Guarda los cambios del integrante"
                  : "Agrega al integrante al equipo"
            }
            onGuardar={guardar}
            onCancelar={guardando ? () => {} : cerrar}
          />
        </VentanaFormulario>
      </FocoErrorProvider>

      <PrivacidadTelefonos token={token} />

      <TituloSeccion style={styles.tituloLista}>
        INTEGRANTES REGISTRADOS ({otros.length + (cuentaAdmin ? 1 : 0)})
      </TituloSeccion>
      <Cuadricula>
        {/* La cuenta de administración siempre va primero */}
        {cuentaAdmin ? (
          <TarjetaFila>
            <View style={styles.flex}>
              {miPerfil ? (
                <FotoBarbero
                  nombre={miPerfil.nombre}
                  foto={miPerfil.foto}
                  color={colors.primaryText}
                  editable
                  onCambiar={(foto) => cambiarFoto(miPerfil, foto)}
                />
              ) : (
                <FotoBarbero
                  nombre={personal.nombre}
                  color={colors.primaryText}
                />
              )}
              <Text
                style={[estilosTexto.titulo, { color: colors.textPrimary }]}
              >
                {miPerfil?.nombre ?? personal.nombre}{" "}
                <IconoEnLinea
                  nombre="shield-checkmark-outline"
                  color={colors.primaryText}
                />
              </Text>
              {yo.error ? (
                <>
                  <Text
                    style={[
                      estilosTexto.subtitulo,
                      { color: colors.peligroTexto },
                    ]}
                  >
                    {yo.error}
                  </Text>
                  <Boton
                    titulo="REINTENTAR"
                    ayuda="Vuelve a cargar tu perfil"
                    variante="secundario"
                    onPress={yo.reintentar}
                    style={styles.reintentar}
                  />
                </>
              ) : !yo.estado ? (
                <ActivityIndicator
                  color={colors.primaryText}
                  style={styles.cargandoYo}
                />
              ) : (
                <>
                  <Text
                    style={[
                      estilosTexto.subtitulo,
                      { color: colors.textSecondary },
                    ]}
                  >
                    Tú · Administrador ·{" "}
                    {atiendoYo ? "Atiende clientes" : "No atiende clientes"}
                  </Text>
                  {miPerfil ? (
                    <Text
                      style={[
                        estilosTexto.subtitulo,
                        { color: colors.textSecondary },
                      ]}
                    >
                      {miPerfil.especialidad || "Sin especialidad"}
                      {puedeComisiones
                        ? ` · Comisión: ${miPerfil.porcentajeGanancia}%`
                        : ""}
                    </Text>
                  ) : null}
                  {miPerfil && yo.estado.pago ? (
                    <AtencionPendiente
                      nombre={miPerfil.nombre}
                      esYo
                      pago={yo.estado.pago}
                      pagosEnApp={PAGOS_EN_APP}
                      ocupado={ocupadoId !== null}
                      onPagar={() =>
                        pagarAtencion(miPerfil.id, miPerfil.nombre, true)
                      }
                      onCancelar={() =>
                        cancelarAtencion(miPerfil.id, miPerfil.nombre, true)
                      }
                    />
                  ) : null}
                </>
              )}
            </View>
            {yo.estado ? (
              <View style={styles.acciones}>
                <BotonIcono
                  icono="create-outline"
                  color={colors.primaryText}
                  etiqueta="Editar mi perfil"
                  ayuda="Abre tus datos en una ventana para editarlos"
                  onPress={editarMiPerfil}
                />
              </View>
            ) : null}
          </TarjetaFila>
        ) : null}

        {otros.map((b) => (
          <TarjetaFila key={b.id}>
            <View style={styles.flex}>
              <FotoBarbero
                nombre={b.nombre}
                foto={b.foto}
                color={colors.primaryText}
                editable
                onCambiar={(foto) => cambiarFoto(b, foto)}
              />
              <Text
                style={[estilosTexto.titulo, { color: colors.textPrimary }]}
              >
                {b.nombre}{" "}
                {b.esAdmin ? (
                  <IconoEnLinea
                    nombre="shield-checkmark-outline"
                    color={colors.primaryText}
                  />
                ) : null}
              </Text>
              <Text
                style={[
                  estilosTexto.subtitulo,
                  { color: colors.textSecondary },
                ]}
              >
                {soyYo(b.id) ? "Tú · " : ""}
                {rolDe(b) === "admin" ? "Administrador" : "Empleado"}
                {b.atiendeClientes === false
                  ? " · No atiende clientes"
                  : " · Atiende clientes"}
              </Text>
              <Text
                style={[
                  estilosTexto.subtitulo,
                  { color: colors.textSecondary },
                ]}
              >
                {b.especialidad || "Sin especialidad"}
                {puedeComisiones ? ` · Comisión: ${b.porcentajeGanancia}%` : ""}
              </Text>
              {b.usuario ? (
                <Text style={[styles.usuario, { color: colors.textSecondary }]}>
                  Usuario: {b.usuario}
                </Text>
              ) : null}
              {equipo.atenciones[b.id] ? (
                <AtencionPendiente
                  nombre={b.nombre}
                  esYo={soyYo(b.id)}
                  pago={equipo.atenciones[b.id]}
                  pagosEnApp={PAGOS_EN_APP}
                  ocupado={ocupadoId !== null}
                  onPagar={() => pagarAtencion(b.id, b.nombre, soyYo(b.id))}
                  onCancelar={() =>
                    cancelarAtencion(b.id, b.nombre, soyYo(b.id))
                  }
                />
              ) : null}
            </View>

            <View style={styles.acciones}>
              <BotonIcono
                icono="create-outline"
                color={colors.primaryText}
                etiqueta={`Editar a ${b.nombre}`}
                ayuda="Abre sus datos en una ventana para editarlos"
                onPress={() => editar(b)}
              />
              {!soyYo(b.id) ? (
                <BotonIcono
                  icono="trash-outline"
                  color={colors.peligroTexto}
                  etiqueta={`Retirar a ${b.nombre}`}
                  ayuda="Pide confirmación antes de retirarlo del equipo"
                  onPress={() => eliminar(b)}
                />
              ) : null}
            </View>
          </TarjetaFila>
        ))}
      </Cuadricula>

      {equipo.error ? (
        <View style={styles.errorPendientes}>
          <Text style={[styles.usuario, { color: colors.peligroTexto }]}>
            No se pudieron cargar los pendientes de pago. {equipo.error}
          </Text>
          <Boton
            titulo="REINTENTAR"
            ayuda="Vuelve a cargar los integrantes pendientes de pago"
            variante="secundario"
            onPress={equipo.recargar}
            style={styles.reintentar}
          />
        </View>
      ) : null}
      {equipo.pendientes.length > 0 ? (
        <>
          <TituloSeccion style={styles.tituloLista}>
            {PAGOS_EN_APP ? "PENDIENTES DE PAGO" : "PENDIENTES DE ACTIVACIÓN"}{" "}
            ({equipo.pendientes.length})
          </TituloSeccion>
          <Cuadricula>
            {equipo.pendientes.map((p) => (
              <TarjetaPendiente
                key={p.id}
                profesional={p}
                pagosEnApp={PAGOS_EN_APP}
                ocupado={ocupadoId !== null}
                onPagar={() => pagarPendiente(p)}
                onCancelar={() => cancelarPendiente(p)}
              />
            ))}
          </Cuadricula>
        </>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  nuevo: { marginTop: 15 },
  cupo: { borderWidth: 1, borderRadius: 10, padding: 12, marginTop: 15 },
  textoCupo: { fontSize: 13, fontWeight: "bold" },
  botonPlanes: { marginTop: 10 },
  tituloLista: { marginTop: 20 },
  flex: { flex: 1 },
  usuario: { fontSize: 12, marginTop: 2 },
  ayuda: { fontSize: 12, marginTop: 2, marginBottom: 8 },
  interruptor: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingTop: 8,
    marginBottom: 10,
  },
  textoInterruptor: { fontSize: 14, fontWeight: "600" },
  acciones: { flexDirection: "row", gap: 12 },
  fotoEdicion: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 8,
  },
  reintentar: { marginTop: 8 },
  cargandoYo: { alignSelf: "flex-start", marginTop: 6 },
  errorPendientes: { marginTop: 12 },
});
