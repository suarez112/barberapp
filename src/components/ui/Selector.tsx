import {
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from "react-native";
import { useAppTheme } from "../../theme/ThemeProvider";
import Tocable from "./Tocable";
import { MARGEN_SELECCION, RADIO_CONTENEDOR, RADIO_SELECCION } from "./medidasVentana";

export type OpcionSelector<T extends string> = { id: T; label: string };

type Props<T extends string> = {
  opciones: readonly OpcionSelector<T>[];
  valor: T;
  onCambiar: (id: T) => void;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
};

// Barra de opciones excluyentes, todas visibles a la vez
export default function Selector<T extends string>({
  opciones,
  valor,
  onCambiar,
  style,
  textStyle,
}: Props<T>) {
  const { colors } = useAppTheme();
  return (
    <View
      accessibilityRole="tablist"
      // Borde con al menos 3:1 contra el fondo, para distinguir la barra
      style={[styles.barra, { borderColor: colors.inputBorder, backgroundColor: colors.cardBg }, style]}
    >
      {opciones.map((o) => {
        const activo = valor === o.id;
        return (
          <Tocable
            key={o.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: activo }}
            aria-selected={activo}
            accessibilityLabel={o.label}
            accessibilityHint={`Muestra ${o.label.toLowerCase()}`}
            onPress={() => onCambiar(o.id)}
            style={styles.opcion}
          >
            {/* La marca va dentro de la pestaña, separada del borde: la pestaña conserva su alto
                (44 px tocables) y la barra no cambia de tamaño */}
            {activo ? <View style={[styles.marca, { backgroundColor: colors.primary }]} /> : null}
            <Text
              style={[
                styles.texto,
                {
                  color: activo ? colors.onPrimary : colors.textSecondary,
                },
                textStyle,
              ]}
            >
              {o.label}
            </Text>
          </Tocable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  barra: {
    flexDirection: "row",
    marginTop: 15,
    marginBottom: 10,
    borderRadius: RADIO_CONTENEDOR,
    borderWidth: 1,
    overflow: "hidden",
  },
  opcion: {
    flex: 1,
    minHeight: 44,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
    // El anillo de foco sigue esta esquina
    borderRadius: RADIO_SELECCION,
  },
  // A MARGEN_SELECCION del borde exterior de la barra (descontado su borde de 1 px)
  marca: {
    ...StyleSheet.absoluteFill,
    margin: MARGEN_SELECCION - 1,
    borderRadius: RADIO_SELECCION,
  },
  texto: { fontWeight: "bold", fontSize: 12 },
});
