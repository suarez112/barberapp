import { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useAppTheme } from "@/theme/ThemeProvider";

type Props = {
  dato: string;
  // Texto (se puede seleccionar) o un elemento ya armado (ej. un enlace de contacto)
  valor: ReactNode;
  // Color del valor cuando es texto (por defecto el principal)
  color?: string;
};

// Fila "dato: valor" para el celular. Si los dos no caben en una línea, el valor pasa a la línea de
// abajo alineado a la derecha; un valor largo se parte en varias líneas sin salirse del borde.
export default function FilaDato({ dato, valor, color }: Props) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.fila}>
      <Text style={[styles.dato, { color: colors.textSecondary }]}>{dato}</Text>
      <View style={styles.valor}>
        {typeof valor === "string" || typeof valor === "number" ? (
          <Text selectable style={[styles.texto, { color: color ?? colors.textPrimary }]}>
            {valor}
          </Text>
        ) : (
          valor
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fila: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    columnGap: 12,
    rowGap: 2,
    paddingVertical: 6,
  },
  dato: { fontSize: 14, flexShrink: 1, maxWidth: "100%" },
  // Crece para ocupar el resto de la línea (o la línea entera si pasó abajo) y alinea a la derecha
  valor: { flexGrow: 1, flexShrink: 1, maxWidth: "100%", alignItems: "flex-end" },
  texto: {
    fontSize: 14,
    fontWeight: "600",
    textAlign: "right",
    fontVariant: ["tabular-nums"],
    // Correos y referencias largas sin espacios se parten en vez de salirse
    overflowWrap: "anywhere",
  } as object,
});
