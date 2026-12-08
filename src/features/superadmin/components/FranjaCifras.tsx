import { Ionicons } from "@expo/vector-icons";
import { ComponentProps, useState } from "react";
import { LayoutChangeEvent, StyleSheet, Text, View } from "react-native";
import { useAppTheme } from "@/theme/ThemeProvider";
import { useCelular } from "../useCelular";

export type Cifra = {
  clave: string;
  titulo: string;
  valor: string;
  detalle?: string;
  // Color solo donde la cifra pide una acción (ej. vencidos, por vencer)
  tono?: "peligro" | "aviso";
  // Ícono decorativo a la izquierda del nombre, siempre en el color neutro del tema
  icono?: ComponentProps<typeof Ionicons>["name"];
};

type Props = {
  cifras: Cifra[];
  // Ancho mínimo de cada cifra: con menos espacio pasan a la fila siguiente
  anchoMinimo?: number;
  // Reparte las cifras en filas del mismo largo (ej. 9 cifras: 5 + 4, no 8 + 1)
  filasParejas?: boolean;
};

// Una sola franja de cifras: sin cajas internas, separadas por divisores finos, números grandes
// con cifras de ancho fijo (tabular-nums) y color solo en las que piden acción.
export default function FranjaCifras({ cifras, anchoMinimo = 150, filasParejas = false }: Props) {
  const { colors } = useAppTheme();
  const celular = useCelular();
  const [ancho, setAncho] = useState(0);
  // Cuántas caben por fila: el divisor va a la izquierda salvo en la primera de cada fila,
  // y arriba en las filas siguientes. Antes de medir el ancho van todas; medido y más angosto que una
  // cifra, va una por fila
  const caben = Math.max(1, Math.min(cifras.length, ancho > 0 ? Math.floor(ancho / anchoMinimo) : cifras.length));
  const porFila = filasParejas ? Math.ceil(cifras.length / Math.ceil(cifras.length / caben)) : caben;
  // La última fila, si queda incompleta, reparte todo el ancho entre sus cifras (9 cifras en dos columnas:
  // la última ocupa la fila entera), así no queda un hueco vacío ni un divisor cortado
  const inicioUltimaFila = Math.floor((cifras.length - 1) / porFila) * porFila;
  const alMedir = (e: LayoutChangeEvent) => setAncho(e.nativeEvent.layout.width);
  const colorTono = { peligro: colors.peligroTexto, aviso: colors.avisoTexto };

  return (
    <View
      onLayout={alMedir}
      style={[styles.franja, { backgroundColor: colors.cardBg, borderColor: colors.cardBorder }]}
    >
      {cifras.map((c, i) => (
        <View
          key={c.clave}
          accessible
          accessibilityLabel={`${c.titulo}: ${c.valor}${c.detalle ? `. ${c.detalle}` : ""}`}
          style={[
            styles.cifra,
            celular && styles.cifraCelular,
            { flexBasis: `${100 / porFila}%`, borderColor: colors.cardBorder },
            i % porFila !== 0 && styles.divisorIzquierdo,
            i >= porFila && styles.divisorSuperior,
            i >= inicioUltimaFila && styles.llenaFila,
          ]}
        >
          <View style={[styles.filaTitulo, (porFila > 4 || (celular && porFila > 1)) && styles.filaTituloAlineada]}>
            {c.icono ? (
              // Decorativo: el nombre y el valor ya se leen en la etiqueta de la cifra
              <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <Ionicons name={c.icono} size={17} color={colors.textSecondary} />
              </View>
            ) : null}
            <Text style={[styles.titulo, { color: colors.textSecondary }]}>{c.titulo}</Text>
          </View>
          <Text style={[styles.valor, { color: c.tono ? colorTono[c.tono] : colors.textPrimary }]}>{c.valor}</Text>
          {c.detalle ? <Text style={[styles.detalle, { color: colors.textSecondary }]}>{c.detalle}</Text> : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  franja: { flexDirection: "row", flexWrap: "wrap", borderWidth: 1, borderRadius: 12, overflow: "hidden" },
  cifra: { flexGrow: 0, flexShrink: 0, paddingVertical: 16, paddingHorizontal: 20 },
  // Celular: menos relleno para que dos cifras quepan parejas en 320-360 px
  cifraCelular: { paddingVertical: 14, paddingHorizontal: 16 },
  divisorIzquierdo: { borderLeftWidth: 1 },
  divisorSuperior: { borderTopWidth: 1 },
  llenaFila: { flexGrow: 1 },
  filaTitulo: { flexDirection: "row", alignItems: "center", gap: 6 },
  // Con muchas cifras por fila (o dos en el celular) los nombres largos pasan a dos líneas: reserva
  // ese alto para que los números queden alineados
  filaTituloAlineada: { minHeight: 36 },
  titulo: { fontSize: 13, fontWeight: "600", flexShrink: 1 },
  valor: { fontSize: 30, fontWeight: "bold", marginTop: 4, fontVariant: ["tabular-nums"] },
  detalle: { fontSize: 12, marginTop: 4, lineHeight: 17 },
});
