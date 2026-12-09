import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";
import Tocable from "@/components/ui/Tocable";
import Insignia from "@/components/ui/Insignia";
import { MINUTOS_ALERTA_COMPLETADA_TARDE } from "@/constants/config";
import { useAppTheme } from "@/theme/ThemeProvider";
import { COLORES, textoSobre } from "@/theme/paleta";
import { Cita, EstadoCita } from "@/types";
import { fechaHoraCita, formatearHora } from "@/utils/fechas";
import { formatearPesos } from "@/utils/formato";
import { paisDeNegocio } from "@/utils/paisNegocio";
import { indicativoDe, paisTelefono } from "@/utils/telefonos";
import { abrirWhatsApp, numeroParaWhatsApp } from "@/utils/whatsapp";
import { useNegocio } from "../../negocio/NegocioProvider";
import IconoEnLinea from "@/components/ui/IconoEnLinea";

export const ESTADO_CITA: Record<EstadoCita, { texto: string; color: string }> = {
  CONFIRMADA: { texto: "Pendiente", color: COLORES.azul },
  COMPLETADA: { texto: "Completada", color: COLORES.verde },
  CANCELADA: { texto: "Cancelada", color: COLORES.rojo },
};

// Minutos entre la hora de la cita y el momento en que se marcó completada
const minutosDeRetraso = (c: Cita) =>
  c.completadaEn
    ? (new Date(c.completadaEn).getTime() -
        fechaHoraCita(c.fecha, c.hora).getTime()) /
      60000
    : 0;

type Props = {
  cita: Cita;
  // Se abrió desde una notificación
  resaltada?: boolean;
  puedeCompletar: boolean;
  esAdmin: boolean;
  onCompletar: (c: Cita) => void;
  onCancelar: (c: Cita) => void;
};

export default function TarjetaCita({
  cita: c,
  resaltada = false,
  puedeCompletar,
  esAdmin,
  onCompletar,
  onCancelar,
}: Props) {
  const { colors } = useAppTheme();
  // Teléfonos antiguos sin indicativo: el del país del negocio
  const { empresa } = useNegocio();
  const indicativoNegocio = indicativoDe(paisTelefono(paisDeNegocio(empresa)));
  const tieneWhatsApp = numeroParaWhatsApp(c.telefono, c.indicativo, indicativoNegocio) !== null;
  const retraso = minutosDeRetraso(c);
  const estado = ESTADO_CITA[c.estado];
  // "03:30 PM" -> "03:30" grande y "PM" pequeño debajo
  const [hora, ampm] = c.hora.split(" ");
  const nota = [styles.nota, { color: colors.textSecondary }];
  const mostrarCompletar = c.estado === "CONFIRMADA" && puedeCompletar;
  const mostrarCancelar = c.estado === "CONFIRMADA" && esAdmin;

  return (
    <View
      style={[
        styles.tarjeta,
        { backgroundColor: colors.cardBg, borderColor: colors.cardBorder },
        resaltada && { borderColor: colors.primaryText, borderWidth: 2 },
      ]}
    >
      <View style={styles.fila}>
        <View
          style={styles.columnaHora}
          accessible
          accessibilityLabel={`Hora ${c.hora}`}
        >
          <Text style={[styles.hora, { color: colors.primaryText }]}>{hora}</Text>
          {ampm ? (
            <Text style={[styles.ampm, { color: colors.textSecondary }]}>{ampm}</Text>
          ) : null}
        </View>

        <View style={styles.datos}>
          <View style={styles.filaTitulo}>
            <Text style={[styles.cliente, { color: colors.textPrimary }]}>
              {c.cliente}
            </Text>
            <View style={styles.insigniaFija}>
              <Insignia texto={estado.texto} color={estado.color} />
            </View>
          </View>
          <Text style={[styles.servicio, { color: colors.textSecondary }]} numberOfLines={1}>
            {c.servicio}
          </Text>
          <Text style={[styles.precio, { color: colors.textPrimary }]}>
            ${formatearPesos(c.precio)}
          </Text>
        </View>
      </View>

      {c.estado === "COMPLETADA" && c.completadaEn ? (
        <Text style={nota}>
          Completada por {c.completadaPor} a las {formatearHora(c.completadaEn)}
          {esAdmin && retraso > MINUTOS_ALERTA_COMPLETADA_TARDE ? (
            <Text style={[styles.alerta, { color: colors.avisoTexto }]}>
              {"  "}
              <IconoEnLinea nombre="warning-outline" color={colors.avisoTexto} /> {Math.round(retraso / 60)} h después
            </Text>
          ) : null}
        </Text>
      ) : null}

      {c.estado === "CANCELADA" && c.canceladaEn ? (
        <Text style={nota}>
          Cancelada por {c.canceladaPor} a las {formatearHora(c.canceladaEn)}
        </Text>
      ) : null}

      {mostrarCompletar || tieneWhatsApp || mostrarCancelar ? (
        <View style={[styles.pie, { borderTopColor: colors.cardBorder }]}>
          {mostrarCompletar ? (
            <View style={styles.acciones}>
              <BotonEstado
                texto="Marcar completada"
                color={COLORES.verde}
                onPress={() => onCompletar(c)}
              />
            </View>
          ) : null}
          {tieneWhatsApp || mostrarCancelar ? (
            <View style={styles.accionesPie}>
              {/* Sin teléfono (el negocio no deja que este empleado lo vea) no hay WhatsApp */}
              {tieneWhatsApp ? (
                <Tocable
                  onPress={() => abrirWhatsApp(c.telefono, c.indicativo, indicativoNegocio)}
                  accessibilityRole="button"
                  accessibilityLabel={`Escribir por WhatsApp a ${c.cliente}`}
                  accessibilityHint="Abre WhatsApp con el número del cliente"
                  style={styles.accionTexto}
                >
                  <Ionicons name="logo-whatsapp" size={22} color={COLORES.whatsapp} />
                  <Text style={[styles.accionTextoLetra, { color: colors.textPrimary }]}>
                    WhatsApp
                  </Text>
                </Tocable>
              ) : null}
              {mostrarCancelar ? (
                <Tocable
                  onPress={() => onCancelar(c)}
                  accessibilityRole="button"
                  accessibilityLabel="Cancelar cita"
                  accessibilityHint="Cambia el estado de esta cita"
                  style={[styles.accionTexto, styles.accionCancelar]}
                >
                  <Text style={[styles.accionTextoLetra, { color: colors.peligroTexto }]}>
                    Cancelar cita
                  </Text>
                </Tocable>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function BotonEstado({
  texto,
  color,
  onPress,
}: {
  texto: string;
  color: string;
  onPress: () => void;
}) {
  return (
    // La zona táctil mide 44 px de alto; el botón que se ve es más compacto
    <Tocable
      accessibilityRole="button"
      accessibilityLabel={texto}
      accessibilityHint="Cambia el estado de esta cita"
      style={styles.zonaBoton}
      onPress={onPress}
    >
      <View style={[styles.botonEstado, { backgroundColor: color }]}>
        <Text style={[styles.botonEstadoTexto, { color: textoSobre(color) }]}>{texto}</Text>
      </View>
    </Tocable>
  );
}

const styles = StyleSheet.create({
  tarjeta: { padding: 12, borderRadius: 10, borderWidth: 1, marginBottom: 10 },
  fila: { flexDirection: "row", alignItems: "center", gap: 12 },
  columnaHora: { width: 64, alignItems: "center" },
  hora: { fontSize: 22, fontWeight: "bold" },
  ampm: { fontSize: 12, fontWeight: "bold" },
  datos: { flex: 1, gap: 2 },
  filaTitulo: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  // 1 px abajo para que una línea quede donde estaba cuando la insignia iba centrada
  cliente: { flex: 1, marginTop: 1, fontSize: 15, fontWeight: "bold" },
  insigniaFija: { flexShrink: 0 },
  servicio: { fontSize: 13 },
  precio: { fontSize: 13, fontWeight: "bold" },
  nota: { fontSize: 12, marginTop: 8 },
  alerta: { fontWeight: "bold" },
  pie: { borderTopWidth: 1, marginTop: 8, paddingTop: 4 },
  acciones: { flexDirection: "row", gap: 10 },
  accionesPie: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  accionTexto: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 4,
  },
  accionCancelar: { marginLeft: "auto" },
  accionTextoLetra: { fontSize: 13, fontWeight: "bold" },
  zonaBoton: { flex: 1, minHeight: 44, justifyContent: "center" },
  botonEstado: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  botonEstadoTexto: { fontWeight: "bold", fontSize: 12 },
});
