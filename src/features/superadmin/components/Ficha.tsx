import { ReactElement } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useAppTheme } from "@/theme/ThemeProvider";
import { useCelular } from "../useCelular";
import FilaDato from "./FilaDato";

// El valor es un texto o un elemento ya armado (ej. un enlace de contacto)
type Props = {
  titulo: string;
  filas: [string, string | ReactElement][];
  // En el celular, el dato arriba y el valor debajo (ej. la actividad reciente: fecha y acción, y su detalle)
  apilada?: boolean;
};

// Tarjeta con un título y pares "dato: valor". En el celular el valor pasa a la línea de abajo
// cuando no cabe al lado del dato (FilaDato), así un valor largo nunca se sale del borde.
export default function Ficha({ titulo, filas, apilada = false }: Props) {
  const { colors } = useAppTheme();
  const celular = useCelular();
  return (
    <View
      style={[
        styles.tarjeta,
        celular && styles.tarjetaCelular,
        { backgroundColor: colors.cardBg, borderColor: colors.cardBorder },
      ]}
    >
      <Text accessibilityRole="header" style={[styles.titulo, { color: colors.primaryText }]}>
        {titulo.toUpperCase()}
      </Text>
      {filas.map(([dato, valor], i) => {
        // Dos filas pueden tener el mismo texto (p. ej. dos acciones el mismo minuto)
        const clave = `${dato}-${i}`;
        if (celular && apilada) {
          return (
            <View key={clave} style={[styles.apilada, i > 0 && { borderTopWidth: 1, borderColor: colors.cardBorder }]}>
              <Text style={[styles.datoApilado, { color: colors.textPrimary }]}>{dato}</Text>
              {typeof valor === "string" ? (
                <Text selectable style={[styles.valorApilado, { color: colors.textSecondary }]}>
                  {valor}
                </Text>
              ) : (
                valor
              )}
            </View>
          );
        }
        if (celular) return <FilaDato key={clave} dato={dato} valor={valor} />;
        return (
          <View key={clave} style={styles.fila}>
            <Text style={[styles.dato, { color: colors.textSecondary }]}>{dato}</Text>
            {typeof valor === "string" ? (
              <Text selectable style={[styles.valor, { color: colors.textPrimary }]}>
                {valor}
              </Text>
            ) : (
              valor
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  // Se encoge en pantallas angostas (320–360 px) en vez de salirse por la derecha
  tarjeta: { flexGrow: 1, flexShrink: 1, flexBasis: 320, minWidth: 0, borderWidth: 1, borderRadius: 12, padding: 20 },
  // Celular: una sola columna, a todo el ancho
  tarjetaCelular: { flexBasis: "auto", padding: 16 },
  titulo: { fontSize: 12, fontWeight: "bold", letterSpacing: 1, marginBottom: 12 },
  fila: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 16, paddingVertical: 6 },
  dato: { fontSize: 14 },
  valor: { fontSize: 14, fontWeight: "600", flexShrink: 1, textAlign: "right", fontVariant: ["tabular-nums"] },
  apilada: { paddingVertical: 10, gap: 4 },
  datoApilado: { fontSize: 14, fontWeight: "600" },
  valorApilado: { fontSize: 14, lineHeight: 20 },
});
