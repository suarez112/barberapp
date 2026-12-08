import { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useAppTheme } from "@/theme/ThemeProvider";

type Props = {
  titulo: string;
  subtitulo?: string;
  // Ocupa el ancho completo de la fila
  ancha?: boolean;
  children: ReactNode;
};

// Tarjeta que envuelve un gráfico: título, subtítulo y el gráfico (con sus valores escritos)
export default function TarjetaGrafico({ titulo, subtitulo, ancha = false, children }: Props) {
  const { colors } = useAppTheme();

  return (
    <View
      style={[
        styles.tarjeta,
        ancha && styles.ancha,
        { backgroundColor: colors.cardBg, borderColor: colors.cardBorder },
      ]}
    >
      <View style={styles.cabecera}>
        <Text accessibilityRole="header" style={[styles.titulo, { color: colors.textPrimary }]}>
          {titulo}
        </Text>
        {subtitulo ? <Text style={[styles.subtitulo, { color: colors.textSecondary }]}>{subtitulo}</Text> : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  // Se encoge en celulares (320–390 px) en vez de salirse de la pantalla
  tarjeta: { flexGrow: 1, flexShrink: 1, flexBasis: 440, minWidth: 0, borderWidth: 1, borderRadius: 12, padding: 20 },
  ancha: { flexBasis: "100%" },
  cabecera: { marginBottom: 12 },
  titulo: { fontSize: 16, fontWeight: "bold" },
  subtitulo: { fontSize: 13, marginTop: 2 },
});
