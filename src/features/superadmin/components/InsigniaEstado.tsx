import { StyleSheet, Text, View } from "react-native";
import { useAppTheme } from "@/theme/ThemeProvider";
import { TonoEstado } from "../formato";

type Props = {
  texto: string;
  tono: TonoEstado;
  // Dato extra tras el estado, en gris (ej. "Venció hace 5 días" o "pagado hasta 14 nov 2027")
  detalle?: string;
  // Líneas máximas del texto (1 en tablas; 2 en el detalle, para que la fecha no se corte en celulares)
  lineas?: number;
};

// Insignia suave de estado: fondo neutro, punto de color y el texto escrito (el color nunca
// es lo único que dice el estado). El punto cambia con el tema claro u oscuro.
export default function InsigniaEstado({ texto, tono, detalle, lineas = 1 }: Props) {
  const { colors } = useAppTheme();
  const color = {
    info: colors.infoTexto,
    exito: colors.exitoTexto,
    peligro: colors.peligroTexto,
    aviso: colors.avisoTexto,
    apagado: colors.apagadoTexto,
    cancelado: colors.canceladoTexto,
  }[tono];
  return (
    <View
      style={[
        styles.insignia,
        lineas > 1 && styles.variasLineas,
        { backgroundColor: colors.inputBg, borderColor: colors.cardBorder },
      ]}
    >
      <View style={[styles.punto, { backgroundColor: color }]} />
      <Text numberOfLines={lineas} style={[styles.texto, { color: colors.textPrimary }]}>
        {texto}
        {detalle ? <Text style={{ color: colors.textSecondary, fontWeight: "normal" }}> · {detalle}</Text> : null}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  insignia: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: "100%",
  },
  // Con dos líneas una píldora redonda se deforma: esquinas suaves
  variasLineas: { borderRadius: 10 },
  punto: { width: 8, height: 8, borderRadius: 4 },
  texto: { fontSize: 12, fontWeight: "600", flexShrink: 1 },
});
