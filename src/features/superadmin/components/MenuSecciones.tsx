import { Ionicons } from "@expo/vector-icons";
import { ComponentProps, ComponentRef, useRef } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { RADIO_HOJA } from "@/components/ui/medidasVentana";
import Tocable from "@/components/ui/Tocable";
import { useFocoAlAbrir } from "@/hooks/useFocoAlAbrir";
import { COLORES } from "@/theme/paleta";
import { useAppTheme } from "@/theme/ThemeProvider";
import { useEscapeCierra } from "@/hooks/useEscapeCierra";

export type OpcionSeccion<Id extends string> = {
  id: Id;
  texto: string;
  icono: ComponentProps<typeof Ionicons>["name"];
};

type Props<Id extends string> = {
  visible: boolean;
  secciones: OpcionSeccion<Id>[];
  activa: Id;
  correo: string;
  onElegir: (id: Id) => void;
  onSalir: () => void;
  onCerrar: () => void;
};

// Menú de secciones en el celular: hoja que sube desde abajo (como el menú de la cabecera de Admin),
// al alcance del pulgar. Se cierra con Escape, tocando fuera o al elegir una sección. La sección
// actual va resaltada como en el menú lateral de Admin.
export default function MenuSecciones<Id extends string>({
  visible,
  secciones,
  activa,
  correo,
  onElegir,
  onSalir,
  onCerrar,
}: Props<Id>) {
  const { colors } = useAppTheme();
  const { bottom } = useSafeAreaInsets();
  const refTitulo = useFocoAlAbrir(visible);
  const refHoja = useRef<ComponentRef<typeof View>>(null);
  useEscapeCierra(visible, onCerrar, refHoja);

  const opcion = (
    clave: string,
    icono: OpcionSeccion<Id>["icono"],
    texto: string,
    ayuda: string,
    onPress: () => void,
    activo = false,
    color?: string,
  ) => {
    const colorTexto = activo ? colors.activoTexto : (color ?? colors.textPrimary);
    return (
      <Tocable
        key={clave}
        accessibilityRole="button"
        accessibilityLabel={texto}
        accessibilityHint={ayuda}
        accessibilityState={{ selected: activo }}
        aria-current={activo ? "page" : undefined}
        onPress={onPress}
        style={[
          styles.opcion,
          { borderColor: "transparent" },
          activo && { backgroundColor: colors.activoBg, borderColor: COLORES.bordeDestacado },
        ]}
      >
        <Ionicons name={icono} size={22} color={activo ? colorTexto : (color ?? colors.primaryText)} />
        <Text style={[styles.textoOpcion, { color: colorTexto }, activo && styles.textoActivo]}>{texto}</Text>
        {activo ? <Ionicons name="checkmark" size={20} color={colorTexto} /> : null}
      </Tocable>
    );
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCerrar} aria-label="Secciones del panel">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cerrar menú"
        accessibilityHint="Vuelve a la sección actual"
        style={styles.fondo}
        onPress={onCerrar}
      />
      <View
        ref={refHoja}
        accessibilityViewIsModal
        style={[styles.hoja, { backgroundColor: colors.cardBg, borderColor: colors.cardBorder, paddingBottom: 12 + bottom }]}
      >
        <View style={[styles.asa, { backgroundColor: colors.cardBorder }]} />
        <Text ref={refTitulo} accessibilityRole="header" style={[styles.titulo, { color: colors.textSecondary }]}>
          SECCIONES
        </Text>
        <ScrollView style={styles.opciones}>
          {secciones.map((s) =>
            opcion(s.id, s.icono, s.texto, `Abre la sección ${s.texto}`, () => onElegir(s.id), activa === s.id),
          )}
          <View style={[styles.pie, { borderColor: colors.cardBorder }]}>
            <Text numberOfLines={1} style={[styles.correo, { color: colors.textSecondary }]}>
              {correo}
            </Text>
            {opcion(
              "salir",
              "log-out-outline",
              "Cerrar sesión",
              "Pide confirmación y cierra tu sesión",
              onSalir,
              false,
              colors.peligroTexto,
            )}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: COLORES.velo },
  hoja: {
    maxHeight: "85%",
    borderTopLeftRadius: RADIO_HOJA,
    borderTopRightRadius: RADIO_HOJA,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  asa: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, marginBottom: 8 },
  titulo: { fontSize: 12, fontWeight: "bold", letterSpacing: 1, marginBottom: 4 },
  // Sin crecer: conserva el alto del contenido y solo se encoge si no cabe
  opciones: { flexGrow: 0, flexShrink: 1 },
  opcion: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 48,
    paddingHorizontal: 12,
    marginBottom: 4,
    borderRadius: 10,
    borderWidth: 1,
  },
  textoOpcion: { flex: 1, fontSize: 16, fontWeight: "600" },
  textoActivo: { fontWeight: "bold" },
  pie: { borderTopWidth: 1, marginTop: 4, paddingTop: 8 },
  correo: { fontSize: 13, paddingHorizontal: 12, marginBottom: 4 },
});
