import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Platform, StyleSheet, Text, View } from "react-native";
import Pantalla from "@/components/layout/Pantalla";
import Boton from "@/components/ui/Boton";
import { Aviso, describirError, registrarCausa } from "@/services/api/errores";
import { esCancelada } from "@/services/api/http";
import { useAppTheme } from "@/theme/ThemeProvider";
import { consultarEstadoPago, ResultadoPago } from "./api";
import AvisoModoPrueba from "./AvisoModoPrueba";
import { avisarRegreso } from "./canalPago";
import { useDestinoPanel } from "../sesion/useDestinoPanel";
import { useConfiguracionPagos } from "./useConfiguracionPagos";
import { elegirResultado, textosResultado } from "../equipo/pendientes";
import { leerPagoProfesional } from "../equipo/retornoPago";

// Esperas (ms) entre consultas automáticas mientras el pago sigue pendiente: unos 50 s en total.
// Pasado ese tiempo queda el botón para consultar a mano.
const ESPERAS_MS = [2000, 3000, 5000, 8000, 12000, 20000];

// A donde vuelve Wompi: /pagar/<referencia>?id=<transacción>. Consulta el estado público
// del pago (no pide iniciar sesión); solo "Ir a mi panel" lleva al inicio de sesión.
export default function ConfirmarPagoScreen() {
  const { colors } = useAppTheme();
  const destinoPanel = useDestinoPanel();
  const { config } = useConfiguracionPagos();
  const modoPrueba = config?.esDePrueba ?? false;
  const { referencia, id } = useLocalSearchParams<{ referencia: string; id?: string }>();
  const [resultado, setResultado] = useState<ResultadoPago | null>(null);
  const [error, setError] = useState<Aviso | null>(null);
  const [intento, setIntento] = useState(0);
  // Consultas automáticas ya hechas y si todavía se espera otra
  const automaticas = useRef(0);
  const [esperando, setEsperando] = useState(false);
  // Marca que guardó Equipo antes de ir a la pasarela (tipo de cargo y nombre); null si no la hay. El tipo que
  // trae el estado público de la orden manda; sin él, decide la marca.
  const [marca] = useState(() => (referencia ? leerPagoProfesional(String(referencia)) : null));
  const cargo = elegirResultado(resultado?.tipo, marca);
  // ¿Sigue abierta la pestaña de la app que abrió este pago? Entonces ella muestra el resultado (con la sesión
  // intacta) y esta solo ofrece cerrarse. Si no responde, queda el camino de siempre (iniciar sesión).
  const [conOriginal, setConOriginal] = useState(false);
  const estadoFinal = resultado?.estado;

  // Avisa a la pestaña original al llegar y otra vez cuando aquí se conoce el resultado (solo la referencia y el
  // id de la transacción: ella vuelve a consultar al backend)
  useEffect(() => {
    if (Platform.OS !== "web" || !referencia) return;
    let vigente = true;
    void avisarRegreso(String(referencia), id ? String(id) : null).then((abierta) => {
      if (vigente && abierta) setConOriginal(true);
    });
    return () => {
      vigente = false;
    };
  }, [referencia, id, estadoFinal]);

  useEffect(() => {
    if (!referencia) return;
    const controlador = new AbortController();
    let temporizador: ReturnType<typeof setTimeout> | undefined;
    consultarEstadoPago(String(referencia), id ? String(id) : undefined, controlador.signal)
      .then((r) => {
        setResultado(r);
        const sigue = r.estado === "pendiente" && automaticas.current < ESPERAS_MS.length;
        setEsperando(sigue);
        if (sigue) {
          temporizador = setTimeout(() => setIntento((n) => n + 1), ESPERAS_MS[automaticas.current]);
          automaticas.current += 1;
        }
      })
      .catch((e) => {
        if (esCancelada(e) || controlador.signal.aborted) return;
        registrarCausa("Estado del pago", e);
        setError(describirError(e, { titulo: "No se pudo consultar el pago", porDefecto: "No se pudo consultar el pago." }));
      });
    return () => {
      controlador.abort();
      clearTimeout(temporizador);
    };
  }, [referencia, id, intento]);

  if (Platform.OS !== "web") return <Redirect href="/" />;

  // Consulta a mano: vuelve a dar otra ronda de consultas automáticas
  const reintentar = () => {
    setError(null);
    setResultado(null);
    automaticas.current = 0;
    setIntento((n) => n + 1);
  };

  const irAlPanel = () => router.replace(destinoPanel);
  // El cargo de un profesional vuelve a Equipo, que consulta la lista otra vez y muestra su estado real.
  // En web la sesión vive en memoria: al volver de la pasarela casi siempre hay que iniciarla de nuevo.
  const irAEquipo = () =>
    destinoPanel === "/admin" || destinoPanel === "/panel"
      ? router.replace({ pathname: destinoPanel, params: { pestana: "equipo" } })
      : router.replace({ pathname: "/login", params: { volverA: "equipo" } });

  // Funciona porque la pestaña la abrió la app; si el navegador no la deja cerrar, queda el texto
  const cerrarEstaPestana = () => {
    try {
      window.close();
    } catch {
      // Se cierra a mano
    }
  };

  const cierre = (
    <>
      <Text style={[styles.texto, { color: colors.textSecondary }]}>
        Ya puedes cerrar esta pestaña y volver a la app.
      </Text>
      <Boton
        titulo="CERRAR ESTA PESTAÑA"
        ayuda="Cierra esta pestaña; el resultado también se ve en la pestaña de la app"
        onPress={cerrarEstaPestana}
        style={styles.boton}
      />
    </>
  );

  const contenido = () => {
    if (error) {
      return (
        <View>
          <Text accessibilityLiveRegion="polite" style={[styles.estado, { color: colors.peligroTexto }]}>
            {error.titulo}
          </Text>
          <Text style={[styles.texto, { color: colors.textSecondary }]}>{error.mensaje}</Text>
          <Boton titulo="REINTENTAR" ayuda="Vuelve a consultar el estado del pago" onPress={reintentar} />
        </View>
      );
    }
    if (!resultado) {
      return (
        <View>
          <ActivityIndicator accessibilityLabel="Consultando tu pago" color={colors.primaryText} style={styles.cargando} />
          <Text style={[styles.texto, styles.centro, { color: colors.textSecondary }]}>Consultando tu pago…</Text>
        </View>
      );
    }

    if (cargo) {
      const textos = textosResultado(resultado.estado, cargo);
      const color =
        resultado.estado === "aprobado"
          ? colors.exitoTexto
          : resultado.estado === "pendiente"
            ? colors.avisoTexto
            : colors.peligroTexto;
      const sigueEsperando = resultado.estado === "pendiente" && esperando;
      return (
        <View>
          <Text accessibilityLiveRegion="polite" style={[styles.estado, { color }]}>
            {textos.titulo}
          </Text>
          <Text style={[styles.texto, { color: colors.textPrimary }]}>{textos.mensaje}</Text>
          {sigueEsperando ? (
            <>
              <ActivityIndicator accessibilityLabel="Esperando la confirmación del pago" color={colors.primaryText} style={styles.cargando} />
              <Text style={[styles.texto, styles.centro, { color: colors.textSecondary }]}>
                Esperando la confirmación de Wompi. No cierres esta página.
              </Text>
            </>
          ) : null}
          <Text style={[styles.nota, { color: colors.textSecondary }]}>Referencia: {referencia}</Text>
          {resultado.estado === "pendiente" && !esperando ? (
            <Boton titulo="CONSULTAR DE NUEVO" ayuda="Vuelve a consultar el estado del pago" onPress={reintentar} style={styles.boton} />
          ) : null}
          {conOriginal ? (
            cierre
          ) : (
            <Boton
              titulo="IR A EQUIPO"
              ayuda="Abre el equipo de tu negocio con el estado actualizado; te pedirá iniciar sesión si hace falta"
              variante={resultado.estado === "pendiente" && !esperando ? "secundario" : "primario"}
              onPress={irAEquipo}
              style={styles.boton}
            />
          )}
        </View>
      );
    }

    if (resultado.estado === "aprobado") {
      return (
        <View>
          <Text accessibilityLiveRegion="polite" style={[styles.estado, { color: colors.exitoTexto }]}>
            ¡Pago aprobado!
          </Text>
          <Text style={[styles.texto, { color: colors.textPrimary }]}>
            Tu plan {resultado.nivel ? `${resultado.nivel.nombre} ` : ""}está activo
            {resultado.vencimiento ? ` hasta el ${resultado.vencimiento}` : ""}.
          </Text>
          <Text style={[styles.nota, { color: colors.textSecondary }]}>Referencia: {referencia}</Text>
          {conOriginal ? (
            cierre
          ) : (
            <Boton titulo="IR A MI PANEL" ayuda="Abre el panel de tu negocio; te pedirá iniciar sesión" onPress={irAlPanel} style={styles.boton} />
          )}
        </View>
      );
    }
    if (resultado.estado === "pendiente") {
      return (
        <View>
          <Text accessibilityLiveRegion="polite" style={[styles.estado, { color: colors.avisoTexto }]}>
            Pago pendiente
          </Text>
          {esperando ? (
            <>
              <ActivityIndicator accessibilityLabel="Esperando la confirmación del pago" color={colors.primaryText} style={styles.cargando} />
              <Text style={[styles.texto, styles.centro, { color: colors.textSecondary }]}>
                Esperando la confirmación de Wompi. No cierres esta página.
              </Text>
            </>
          ) : (
            <>
              <Text style={[styles.texto, { color: colors.textSecondary }]}>
                Wompi todavía no confirma el pago. Si ya pagaste, vuelve a consultar en unos instantes.
              </Text>
              <Boton titulo="CONSULTAR DE NUEVO" ayuda="Vuelve a consultar el estado del pago" onPress={reintentar} />
            </>
          )}
          {conOriginal ? cierre : null}
        </View>
      );
    }
    return (
      <View>
        <Text accessibilityLiveRegion="polite" style={[styles.estado, { color: colors.peligroTexto }]}>
          Pago rechazado
        </Text>
        <Text style={[styles.texto, { color: colors.textSecondary }]}>
          No se cobró nada y tu plan no cambió. Puedes intentarlo de nuevo: se crea un pago nuevo.
        </Text>
        {conOriginal ? (
          cierre
        ) : (
          <Boton titulo="INTENTAR OTRA VEZ" ayuda="Vuelve a la página de pago" onPress={() => router.replace("/pagar")} style={styles.boton} />
        )}
      </View>
    );
  };

  return (
    <Pantalla cabecera={{ onVolver: cargo ? irAEquipo : irAlPanel }}>
      <View style={styles.pagina}>
        <Text accessibilityRole="header" style={[styles.titulo, { color: colors.textPrimary }]}>
          Resultado del pago
        </Text>
        {modoPrueba ? <AvisoModoPrueba /> : null}
        {contenido()}
      </View>
    </Pantalla>
  );
}

const styles = StyleSheet.create({
  pagina: { paddingVertical: 20 },
  titulo: { fontSize: 24, fontWeight: "bold", marginBottom: 16 },
  cargando: { marginTop: 30 },
  estado: { fontSize: 22, fontWeight: "bold", marginBottom: 8 },
  texto: { fontSize: 14, marginBottom: 12 },
  centro: { textAlign: "center" },
  nota: { fontSize: 12, marginBottom: 16 },
  boton: { marginTop: 8 },
});
