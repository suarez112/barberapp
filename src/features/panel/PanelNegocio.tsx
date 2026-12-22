import { useLocalSearchParams } from "expo-router";
import PanelAdaptable, {
  useModoPanel,
} from "@/components/layout/PanelAdaptable";
import Pantalla from "@/components/layout/Pantalla";
import Boton from "@/components/ui/Boton";
import PantallaAviso from "@/components/ui/PantallaAviso";
import TextoInfo from "@/components/ui/TextoInfo";
import { APP_NOMBRE } from "@/config/app";
import { useAppTheme } from "@/theme/ThemeProvider";
import { Dia } from "@/types";
import { avisar } from "@/utils/dialogos";
import { crearDia, diaDeHoy } from "@/utils/fechas";
import { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useAgenda } from "../agenda/AgendaProvider";
import AgendaTab from "../agenda/AgendaTab";
import { listarAgenda } from "../agenda/api";
import BotonNuevaCita from "../agenda/components/BotonNuevaCita";
import NuevaCitaHoja from "../agenda/components/NuevaCitaHoja";
import BloqueoSemanal from "../bloqueos/BloqueoSemanal";
import CarteraPanel from "../cartera/CarteraPanel";
import ClientesTab from "../clientes/ClientesTab";
import { Suscripcion } from "../cuenta/api";
import { DestinoGuia } from "../guia/PrimerosPasos";
import { useNegocio } from "../negocio/NegocioProvider";
import { useNotificaciones } from "../notificaciones/NotificacionesProvider";
import { useAvisarError } from "../sesion/useAvisarError";
import { useCerrarSesion } from "../sesion/useCerrarSesion";
import { Personal } from "../sesion/usePersonal";
import PanelTabBar, { Pestana, PestanaPanel } from "./components/PanelTabBar";
import PerfilBadge from "./components/PerfilBadge";
import SelectorSupervision from "./components/SelectorSupervision";
import NegocioTab from "./NegocioTab";
import { RefrescoPanelProvider } from "./RefrescoPanel";
import { useCargarPanel } from "./useCargarPanel";
import { useSalirDelPanel } from "./useSalirDelPanel";

type Props = {
  personal: Personal;
  // Contenido fijo arriba (ej. aviso de días de prueba). Si es una función recibe la pestaña
  // abierta y `irA`, que lleva a una pantalla del panel (ej. los pasos de la guía inicial)
  encabezado?:
    | ReactNode
    | ((
        pestana: PestanaPanel,
        irA: (destino: DestinoGuia) => void,
      ) => ReactNode);
  // Pestaña "Mi negocio" (solo administradores)
  miNegocio?: ReactNode;
  // Administradores: el backend respondió 402 (la suscripción venció con la app abierta)
  onSuscripcionVencida?: () => void;
  // Administradores: plan y cupo del equipo; onEquipoCambiado lo vuelve a consultar
  suscripcion?: Suscripcion | null;
  onEquipoCambiado?: () => void;
};

const PESTANA_AGENDA: Pestana = {
  id: "AGENDAMIENTOS",
  icono: "list",
  label: "Agenda",
};
const PESTANA_BLOQUEOS: Pestana = {
  id: "BLOQUEOS",
  icono: "calendar-outline",
  label: "Bloqueos",
};
const PESTANA_CLIENTES: Pestana = {
  id: "CLIENTES",
  icono: "people-outline",
  label: "Clientes",
};
const PESTANA_CARTERA: Pestana = {
  id: "CARTERA",
  icono: "wallet-outline",
  label: "Cartera",
};
const PESTANA_NEGOCIO: Pestana = {
  id: "NEGOCIO",
  icono: "storefront-outline",
  label: "Equipo",
};
const PESTANA_MI_NEGOCIO: Pestana = {
  id: "MI_NEGOCIO",
  icono: "business-outline",
  label: "Mi negocio",
};

// Panel del negocio: agenda, bloqueos, clientes, cartera y administración.
// Lo usan el personal (/panel) y la cuenta del administrador (/admin).
export default function PanelNegocio({
  personal,
  encabezado,
  miNegocio,
  onSuscripcionVencida,
  suscripcion = null,
  onEquipoCambiado,
}: Props) {
  const { colors } = useAppTheme();
  const modo = useModoPanel();
  const { empresa, barberos } = useNegocio();
  const cerrarSesion = useCerrarSesion();
  const { cargando, error, inactivo, recargar } = useCargarPanel(
    personal.token,
  );
  // ?pestana=equipo (al volver de pagar el cargo de un profesional) abre Equipo
  const { pestana: pestanaPedida } = useLocalSearchParams<{
    pestana?: string;
  }>();
  const [pestana, setPestana] = useState<PestanaPanel>(
    pestanaPedida === "equipo" ? "NEGOCIO" : "AGENDAMIENTOS",
  );
  // Sección de Equipo que se abre (cambia la llave para abrirla aunque ya estuviera en esa pestaña)
  const [seccionEquipo, setSeccionEquipo] = useState<{
    seccion: "EQUIPO" | "SERVICIOS";
    n: number;
  }>({
    seccion: "EQUIPO",
    n: 0,
  });
  // Se guarda aquí para conservar el día elegido al cambiar de pestaña
  const [diaAgenda, setDiaAgenda] = useState<Dia>(diaDeHoy);
  const [supervisadoId, setSupervisadoId] = useState<string | null>(null);
  // Cita que se abrió desde una notificación (se muestra resaltada)
  const [citaResaltadaId, setCitaResaltadaId] = useState<string | null>(null);
  const { citas, setCitas } = useAgenda();
  const [nuevaCitaAbierta, setNuevaCitaAbierta] = useState(false);
  const { citaPendiente, limpiarCitaPendiente } = useNotificaciones();
  const citaYaRecargada = useRef<string | null>(null);
  const avisarError = useAvisarError();
  // La pestaña abierta deja aquí su función de actualizar (deslizar hacia abajo)
  const refrescoPestanaRef = useRef<(() => Promise<unknown>) | null>(null);
  const registrarRefresco = useCallback(
    (funcion: (() => Promise<unknown>) | null) => {
      refrescoPestanaRef.current = funcion;
    },
    [],
  );
  const deslizarParaActualizar = async () => {
    try {
      await refrescoPestanaRef.current?.();
    } catch (e) {
      avisarError(e, { titulo: "No se pudo actualizar" });
    }
  };

  // Al tocar una notificación: va a la agenda, al día y al profesional de esa cita.
  // Si la cita es nueva y todavía no está en la agenda, se recarga una vez.
  /* eslint-disable react-hooks/set-state-in-effect -- responde a un evento externo (la notificación tocada) */
  useEffect(() => {
    if (!citaPendiente || !empresa || cargando) return;
    const cita = citas.find((c) => c.id === citaPendiente);
    if (cita) {
      setPestana("AGENDAMIENTOS");
      setDiaAgenda(crearDia(cita.fecha));
      setSupervisadoId(cita.barberoId);
      setCitaResaltadaId(cita.id);
      limpiarCitaPendiente();
    } else if (citaYaRecargada.current !== citaPendiente) {
      citaYaRecargada.current = citaPendiente;
      recargar();
    } else {
      limpiarCitaPendiente();
      avisar(
        "Cita no encontrada",
        "No encontramos esa cita en tu agenda. Puede que ya no exista.",
        "aviso",
      );
    }
    // recargar y limpiarCitaPendiente cambian en cada render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [citaPendiente, citas, empresa, cargando]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Un administrador pasa a la pantalla de planes; un empleado ve el aviso de abajo
  useEffect(() => {
    if (inactivo) onSuscripcionVencida?.();
    // Solo cuando llega el 402
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inactivo]);

  // Los datos del integrante vienen frescos del servidor (ej. si cambió su rol)
  const yo = personal.barbero
    ? (barberos.find((b) => b.id === personal.barbero?.id) ?? personal.barbero)
    : null;
  const esAdmin = yo ? yo.esAdmin : personal.esAdmin;
  // El admin elige de quién ver agenda y bloqueos; un integrante ve lo suyo
  // Solo aparecen quienes reciben citas (la administradora, si activó "Yo también atiendo clientes")
  const atienden = barberos.filter((b) => b.atiendeClientes !== false);
  const profesional = esAdmin
    ? (barberos.find((b) => b.id === supervisadoId) ??
      yo ??
      atienden[0] ??
      barberos[0] ??
      null)
    : yo;

  // Todos los administradores (cuenta o integrante) ven las mismas pestañas;
  // un empleado solo su agenda y su cartera.
  const pestanas = esAdmin
    ? [
        PESTANA_AGENDA,
        PESTANA_BLOQUEOS,
        PESTANA_CLIENTES,
        PESTANA_CARTERA,
        PESTANA_NEGOCIO,
        ...(miNegocio ? [PESTANA_MI_NEGOCIO] : []),
      ]
    : [PESTANA_AGENDA, PESTANA_CARTERA];
  const activa: PestanaPanel = pestanas.some((p) => p.id === pestana)
    ? pestana
    : "AGENDAMIENTOS";
  // Atrás: desde otra pestaña vuelve a la agenda; en la agenda pide cerrar sesión
  const salir = useSalirDelPanel({
    enInicial: activa === "AGENDAMIENTOS",
    irAInicial: () => setPestana("AGENDAMIENTOS"),
  });

  const irA = (destino: DestinoGuia) => {
    if (destino === "SERVICIOS") {
      setSeccionEquipo((a) => ({ seccion: "SERVICIOS", n: a.n + 1 }));
      setPestana("NEGOCIO");
    } else {
      setPestana("MI_NEGOCIO");
    }
  };

  const sinProfesionales = (
    <TextoInfo>
      Aún no hay profesionales en el equipo. Agrégalos en la pestaña Equipo.
    </TextoInfo>
  );

  const contenido = () => {
    if (!empresa) {
      return cargando ? (
        <ActivityIndicator color={colors.primaryText} style={styles.cargando} />
      ) : (
        <View>
          <TextoInfo>
            {error ?? "No se pudieron cargar los datos del negocio."}
          </TextoInfo>
          <Boton
            titulo="REINTENTAR"
            ayuda="Vuelve a cargar el panel"
            variante="secundario"
            onPress={recargar}
          />
        </View>
      );
    }

    switch (activa) {
      case "AGENDAMIENTOS":
        return profesional ? (
          <AgendaTab
            profesional={profesional}
            personal={personal}
            dia={diaAgenda}
            onCambiarDia={(d) => {
              setDiaAgenda(d);
              setCitaResaltadaId(null);
            }}
            citaResaltadaId={citaResaltadaId}
          />
        ) : (
          sinProfesionales
        );
      case "BLOQUEOS":
        return profesional ? (
          <BloqueoSemanal
            key={profesional.id}
            token={personal.token}
            esAdmin={esAdmin}
            profesional={profesional}
            apertura={empresa.horarioApertura}
            cierre={empresa.horarioCierre}
            horario={empresa.horario}
          />
        ) : (
          sinProfesionales
        );
      case "CLIENTES":
        return <ClientesTab token={personal.token} />;
      case "CARTERA":
        return <CarteraPanel token={personal.token} esAdmin={esAdmin} />;
      case "NEGOCIO":
        return (
          <NegocioTab
            key={seccionEquipo.n}
            seccionInicial={seccionEquipo.seccion}
            personal={personal}
            suscripcion={suscripcion}
            onEquipoCambiado={onEquipoCambiado}
          />
        );
      case "MI_NEGOCIO":
        return miNegocio;
    }
  };

  if (inactivo && !onSuscripcionVencida) {
    return (
      <Pantalla cabecera={{ onSalir: salir }}>
        <PantallaAviso
          icono="storefront-outline"
          titulo="Negocio inactivo"
          mensaje={inactivo}
        >
          <Boton
            titulo="CERRAR SESIÓN"
            ayuda="Sale de tu cuenta en este celular"
            variante="secundario"
            onPress={cerrarSesion}
            style={styles.botonAviso}
          />
        </PantallaAviso>
      </Pantalla>
    );
  }

  // "Nueva cita": en la agenda, para quien tenga a quién agendar
  const puedeAgendar = activa === "AGENDAMIENTOS" && !!empresa && !!profesional;
  const citaCreada = async () => {
    setNuevaCitaAbierta(false);
    avisar("Cita agendada", "La cita quedó en la agenda.", "exito");
    try {
      setCitas(await listarAgenda(personal.token));
    } catch (e) {
      avisarError(e, { titulo: "No se pudo actualizar la agenda" });
    }
  };

  const conSupervision =
    esAdmin &&
    atienden.length > 0 &&
    (activa === "AGENDAMIENTOS" || activa === "BLOQUEOS");

  const fijo =
    conSupervision && profesional ? (
      <View
        style={[
          styles.fijo,
          { backgroundColor: colors.bg, borderBottomColor: colors.cardBorder },
        ]}
      >
        <SelectorSupervision
          compacto
          barberos={atienden}
          seleccionadoId={profesional.id}
          onSeleccionar={(b) => setSupervisadoId(b.id)}
        />
      </View>
    ) : undefined;

  const flotante = puedeAgendar ? (
    <BotonNuevaCita onPress={() => setNuevaCitaAbierta(true)} />
  ) : undefined;

  const cuerpo = (
    <>
      <RefrescoPanelProvider registrar={registrarRefresco}>
        <View
          style={
            puedeAgendar && modo === "movil"
              ? styles.cuerpoConFlotante
              : undefined
          }
        >
          {empresa &&
          modo !== "ancho" &&
          (modo !== "movil" || activa === "MI_NEGOCIO") ? (
            <PerfilBadge
              nombre={yo?.nombre ?? personal.nombre}
              esAdmin={esAdmin}
              esCuentaAdmin={personal.esCuentaAdmin}
              porcentaje={yo?.porcentajeGanancia}
              empresa={empresa}
            />
          ) : null}
          {typeof encabezado === "function"
            ? encabezado(activa, irA)
            : encabezado}
          {contenido()}
        </View>
      </RefrescoPanelProvider>
      {nuevaCitaAbierta && profesional ? (
        <NuevaCitaHoja
          personal={personal}
          esAdmin={esAdmin}
          profesionales={esAdmin ? atienden : [profesional]}
          profesionalInicial={profesional}
          diaInicial={diaAgenda}
          onCerrar={() => setNuevaCitaAbierta(false)}
          onCreada={citaCreada}
        />
      ) : null}
    </>
  );

  // Web con ancho suficiente: menú lateral y el contenido al lado
  if (modo !== "movil") {
    const nombreRol = personal.esCuentaAdmin
      ? "Administración"
      : esAdmin
        ? "Administrador"
        : "Empleado";
    return (
      <PanelAdaptable
        modo={modo}
        secciones={pestanas.map((p) => ({
          id: p.id,
          texto: p.label,
          icono: p.icono,
        }))}
        activa={activa}
        onCambiar={setPestana}
        titulo={empresa?.nombre ?? APP_NOMBRE}
        usuario={yo?.nombre ?? personal.nombre}
        rol={nombreRol}
        onSalir={salir}
        fijo={fijo}
        flotante={flotante}
      >
        {cuerpo}
      </PanelAdaptable>
    );
  }

  return (
    <Pantalla
      cabecera={{ onSalir: salir }}
      pie={
        <PanelTabBar
          pestanas={pestanas}
          activa={activa}
          onCambiar={setPestana}
        />
      }
      fijo={fijo}
      alRefrescar={empresa ? deslizarParaActualizar : undefined}
      flotante={flotante}
    >
      {cuerpo}
    </Pantalla>
  );
}

const styles = StyleSheet.create({
  cargando: { marginTop: 30 },
  fijo: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  cuerpoConFlotante: { paddingBottom: 76 },
  botonAviso: { marginTop: 24, alignSelf: "stretch" },
});
