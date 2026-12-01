import { Ionicons } from "@expo/vector-icons";
import { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import Tocable from "@/components/ui/Tocable";
import { useAppTheme } from "@/theme/ThemeProvider";
import FilaDato from "./FilaDato";

export type DatoTarjeta = { dato: string; valor: ReactNode; color?: string };

type Props = {
  titulo: string;
  subtitulo?: string;
  // Insignia de estado, arriba a la derecha
  insignia?: ReactNode;
  // Texto suelto bajo el título (ej. el mensaje de una PQRS)
  cuerpo?: ReactNode;
  datos?: DatoTarjeta[];
  // Botones al pie (ej. Re-sincronizar, Editar); solo en tarjetas sin onPress
  pie?: ReactNode;
  // Con onPress toda la tarjeta es un botón (Enter o Espacio la abren); necesita etiqueta y ayuda
  onPress?: () => void;
  etiqueta?: string;
  ayuda?: string;
};

// Tarjeta de una fila de lista en el celular (en el computador las listas son Tabla): título y
// código arriba, insignia a la derecha y debajo los datos en filas etiquetadas.
export default function TarjetaLista({ titulo, subtitulo, insignia, cuerpo, datos = [], pie, onPress, etiqueta, ayuda }: Props) {
  const { colors } = useAppTheme();
  const contenido = (
    <>
      <View style={styles.cabecera}>
        <View style={styles.nombre}>
          <Text style={[styles.titulo, { color: colors.textPrimary }]}>{titulo}</Text>
          {subtitulo ? <Text style={[styles.subtitulo, { color: colors.textSecondary }]}>{subtitulo}</Text> : null}
        </View>
        {insignia ? <View style={styles.insignia}>{insignia}</View> : null}
        {onPress ? <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} style={styles.flecha} /> : null}
      </View>
      {cuerpo}
      {datos.length > 0 ? (
        <View style={[styles.datos, { borderColor: colors.cardBorder }]}>
          {datos.map((d) => (
            <FilaDato key={d.dato} dato={d.dato} valor={d.valor} color={d.color} />
          ))}
        </View>
      ) : null}
    </>
  );
  const estilo = [styles.tarjeta, { backgroundColor: colors.cardBg, borderColor: colors.cardBorder }];

  if (onPress) {
    return (
      <Tocable
        accessibilityRole="button"
        accessibilityLabel={etiqueta ?? titulo}
        accessibilityHint={ayuda}
        onPress={onPress}
        style={estilo}
      >
        {contenido}
      </Tocable>
    );
  }
  return (
    <View style={estilo}>
      {contenido}
      {pie ? <View style={styles.pie}>{pie}</View> : null}
    </View>
  );
}

// Lista de tarjetas apiladas a todo el ancho, con su texto cuando está vacía
export function ListaTarjetas({ vacio, children }: { vacio: string; children: ReactNode[] }) {
  const { colors } = useAppTheme();
  if (children.length === 0) {
    return (
      <View style={[styles.vacio, { borderColor: colors.cardBorder, backgroundColor: colors.cardBg }]}>
        <Text style={[styles.textoVacio, { color: colors.textSecondary }]}>{vacio}</Text>
      </View>
    );
  }
  return <View style={styles.lista}>{children}</View>;
}

const styles = StyleSheet.create({
  lista: { gap: 12 },
  tarjeta: { minHeight: 44, borderWidth: 1, borderRadius: 12, padding: 16, gap: 8 },
  cabecera: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  nombre: { flex: 1, minWidth: 0 },
  titulo: { fontSize: 15, fontWeight: "bold", lineHeight: 20 },
  subtitulo: { fontSize: 13, marginTop: 2 },
  insignia: { flexShrink: 0, maxWidth: "50%", alignItems: "flex-end" },
  flecha: { marginTop: 1 },
  datos: { borderTopWidth: 1, paddingTop: 4 },
  pie: { marginTop: 4, gap: 8 },
  vacio: { borderWidth: 1, borderRadius: 12 },
  textoVacio: { padding: 24, textAlign: "center", fontSize: 14 },
});
