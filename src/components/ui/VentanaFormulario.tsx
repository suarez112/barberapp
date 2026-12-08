import { ComponentRef, ReactNode, useRef } from "react";
import {
  DimensionValue,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppTheme } from "@/theme/ThemeProvider";
import { useEscapeCierra } from "@/hooks/useEscapeCierra";
import { useFocoAlAbrir } from "@/hooks/useFocoAlAbrir";
import { useTecladoWeb } from "@/hooks/useTecladoWeb";
import { COLORES } from "@/theme/paleta";
import BotonIcono from "./BotonIcono";
import { ANCHO_CENTRADA, RADIO_HOJA } from "./medidasVentana";

type Props = {
  visible: boolean;
  titulo: string;
  // Texto corto debajo del título (opcional)
  descripcion?: string;
  onCerrar: () => void;
  // Mientras guarda no se puede cerrar
  ocupado?: boolean;
  // Desde este ancho va centrada (por defecto ANCHO_CENTRADA); por debajo, hoja desde abajo
  anchoCentrada?: number;
  // Alto máximo de la hoja (por defecto "92%")
  altoMaximoHoja?: DimensionValue;
  // En la web, la hoja sube sobre el teclado del celular (por defecto no)
  sobreTecladoWeb?: boolean;
  children: ReactNode;
};

// Ventana modal para un formulario (editar un integrante, tu perfil...). El fondo no la
// cierra al tocarlo, para no perder lo que se llenó: se cierra con la X o con Cancelar.
export default function VentanaFormulario({
  visible,
  titulo,
  descripcion,
  onCerrar,
  ocupado = false,
  anchoCentrada = ANCHO_CENTRADA,
  altoMaximoHoja,
  sobreTecladoWeb = false,
  children,
}: Props) {
  const { colors } = useAppTheme();
  const { bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const centrada = width >= anchoCentrada;
  const teclado = useTecladoWeb(sobreTecladoWeb && visible && !centrada);
  const cerrar = ocupado ? () => {} : onCerrar;
  // Al abrir, el foco va al primer campo del formulario (o al título si no hay campos)
  const refContenido = useRef<ComponentRef<typeof View>>(null);
  const refTitulo = useFocoAlAbrir(visible, refContenido);
  // Web: Escape la cierra al primer intento, aunque el foco esté en un campo, y solo si no hay otra
  // ventana encima (la lista de un Desplegable, un aviso)
  useEscapeCierra(visible && !ocupado, onCerrar, refContenido);

  return (
    <Modal
      visible={visible}
      transparent
      animationType={centrada ? "fade" : "slide"}
      onRequestClose={cerrar}
      // En la web el Modal es el elemento con role="dialog": su nombre accesible es el título
      aria-label={titulo}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={[styles.raiz, centrada ? styles.raizCentrada : styles.raizHoja, teclado > 0 && { paddingBottom: teclado }]}
      >
        <View style={[styles.fondo, { backgroundColor: COLORES.velo }]} />
        <View
          accessibilityViewIsModal
          style={[
            styles.ventana,
            centrada ? styles.centrada : styles.hoja,
            !centrada && altoMaximoHoja !== undefined && { maxHeight: altoMaximoHoja },
            {
              backgroundColor: colors.bg,
              borderColor: colors.cardBorder,
              paddingBottom: centrada ? 20 : 12 + bottom,
            },
          ]}
        >
          {!centrada ? <View style={[styles.asa, { backgroundColor: colors.cardBorder }]} /> : null}
          <View style={styles.cabecera}>
            <Text ref={refTitulo} accessibilityRole="header" style={[styles.titulo, { color: colors.textPrimary }]}>
              {titulo}
            </Text>
            <BotonIcono
              icono="close"
              color={colors.textPrimary}
              etiqueta="Cerrar"
              ayuda="Cierra la ventana sin guardar"
              tamano={24}
              onPress={cerrar}
            />
          </View>
          {descripcion ? (
            <Text style={[styles.descripcion, { color: colors.textSecondary }]}>{descripcion}</Text>
          ) : null}
          <ScrollView
            keyboardShouldPersistTaps="handled"
            style={styles.scroll}
            contentContainerStyle={styles.contenido}
            // En computador la barra deja ver que hay más abajo; en celular basta el gesto
            showsVerticalScrollIndicator={centrada}
          >
            <View ref={refContenido}>{children}</View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  raiz: { flex: 1 },
  raizHoja: { justifyContent: "flex-end" },
  raizCentrada: { justifyContent: "center", alignItems: "center", padding: 24 },
  fondo: { ...StyleSheet.absoluteFill },
  ventana: { borderWidth: 1, paddingHorizontal: 16 },
  hoja: { maxHeight: "92%", borderTopLeftRadius: RADIO_HOJA, borderTopRightRadius: RADIO_HOJA, borderBottomWidth: 0, paddingTop: 8 },
  // Usa todo el alto disponible (raizCentrada ya deja 24 px de margen): con "90%" el área con
  // scroll era más baja que el formulario y el último campo quedaba cortado contra el borde
  centrada: { width: "100%", maxWidth: 520, maxHeight: "100%", borderRadius: 14, paddingTop: 12, paddingHorizontal: 20 },
  asa: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, marginBottom: 4 },
  cabecera: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  titulo: { fontSize: 20, fontWeight: "bold", flex: 1 },
  descripcion: { fontSize: 13, lineHeight: 18, marginBottom: 8 },
  // El área con scroll recorta lo que sobresale: sin este margen se cortaban las esquinas de
  // los campos que tocan el borde y el anillo rojo de error. Se extiende 4 px sobre el relleno
  // de la ventana y los devuelve como relleno: los campos quedan donde estaban.
  scroll: { marginHorizontal: -4 },
  // Espacio al final: los botones no quedan pegados al borde inferior al bajar del todo
  contenido: { paddingTop: 8, paddingBottom: 16, paddingHorizontal: 4 },
});
