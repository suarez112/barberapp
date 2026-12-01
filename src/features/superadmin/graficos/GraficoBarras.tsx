import { StyleSheet, Text, View } from "react-native";
import { useAppTheme } from "@/theme/ThemeProvider";
import { formatearNumero } from "../formato";
import { useCelular } from "../useCelular";
import { useColoresGrafico } from "./colores";
import { TAM_ETIQUETA } from "./tipografia";

export type BarraDato = {
  etiqueta: string;
  valor: number;
  // Texto pequeño bajo la etiqueta (ej. "2 activos")
  detalle?: string;
  // Solo cuando el color significa algo (ej. el estado del negocio); si no, el color del tema
  color?: string;
};

type Props = {
  datos: BarraDato[];
  // Resumen para lectores de pantalla; se le agregan las etiquetas y los valores
  descripcion: string;
  vacio?: string;
  formatoValor?: (valor: number) => string;
  anchoEtiqueta?: number;
};

// Barras horizontales dibujadas con Views, todas del mismo color del tema salvo que el color
// signifique algo. La etiqueta y el número van siempre escritos.
export default function GraficoBarras({
  datos,
  descripcion,
  vacio = "Aún no hay datos.",
  formatoValor = formatearNumero,
  anchoEtiqueta = 120,
}: Props) {
  const { colors } = useAppTheme();
  const { paleta } = useColoresGrafico();
  const celular = useCelular();
  const maximo = Math.max(1, ...datos.map((d) => d.valor));

  if (datos.length === 0 || datos.every((d) => d.valor === 0)) {
    return <Text style={[styles.vacio, { color: colors.textSecondary }]}>{vacio}</Text>;
  }

  return (
    <View
      role="img"
      aria-label={`${descripcion}. ${datos
        .map((d) => `${d.etiqueta}: ${formatoValor(d.valor)}${d.detalle ? `, ${d.detalle}` : ""}`)
        .join("; ")}.`}
      style={styles.lista}
    >
      {datos.map((d, i) =>
        celular ? (
          // Celular: la etiqueta y el valor arriba, y la barra debajo a todo el ancho (la etiqueta no
          // le quita sitio a la barra y se lee completa)
          <View key={`${d.etiqueta}-${i}`} style={styles.filaCelular}>
            <View style={styles.cabeceraCelular}>
              <View style={styles.etiquetaCelular}>
                <Text style={[styles.texto, { color: colors.textPrimary }]}>{d.etiqueta}</Text>
                {d.detalle ? <Text style={[styles.detalle, { color: colors.textSecondary }]}>{d.detalle}</Text> : null}
              </View>
              <Text style={[styles.valor, { color: colors.textPrimary }]}>{formatoValor(d.valor)}</Text>
            </View>
            <View style={styles.pista}>
              {d.valor > 0 ? (
                <View
                  style={[
                    styles.barra,
                    { width: `${(d.valor / maximo) * 100}%`, backgroundColor: d.color ?? paleta[0] },
                  ]}
                />
              ) : null}
            </View>
          </View>
        ) : (
        <View key={`${d.etiqueta}-${i}`} style={styles.fila}>
          <View style={[styles.etiqueta, { width: anchoEtiqueta }]}>
            <Text numberOfLines={1} style={[styles.texto, { color: colors.textPrimary }]}>
              {d.etiqueta}
            </Text>
            {d.detalle ? <Text style={[styles.detalle, { color: colors.textSecondary }]}>{d.detalle}</Text> : null}
          </View>
          <View style={styles.pista}>
            {d.valor > 0 ? (
              <View
                style={[
                  styles.barra,
                  { width: `${(d.valor / maximo) * 100}%`, backgroundColor: d.color ?? paleta[0] },
                ]}
              />
            ) : null}
          </View>
          <Text style={[styles.valor, { color: colors.textPrimary }]}>{formatoValor(d.valor)}</Text>
        </View>
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  lista: { gap: 12 },
  fila: { flexDirection: "row", alignItems: "center", gap: 12 },
  // En pantallas angostas la etiqueta no pasa del 40 % para dejar sitio a la barra y al número
  etiqueta: { maxWidth: "40%" },
  texto: { fontSize: TAM_ETIQUETA },
  detalle: { fontSize: TAM_ETIQUETA - 1, marginTop: 1 },
  filaCelular: { gap: 4 },
  cabeceraCelular: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 },
  etiquetaCelular: { flex: 1, minWidth: 0 },
  pista: { flex: 1, height: 14, justifyContent: "center" },
  // Barra fina con el extremo de los datos redondeado
  barra: { height: 12, minWidth: 3, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  valor: { minWidth: 44, fontSize: TAM_ETIQUETA, fontWeight: "600", textAlign: "right", fontVariant: ["tabular-nums"] },
  vacio: { fontSize: 13, paddingVertical: 24, textAlign: "center" },
});
