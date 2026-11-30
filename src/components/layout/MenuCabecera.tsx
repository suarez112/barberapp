import { Ionicons } from "@expo/vector-icons";
import { ComponentProps, useState } from "react";
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, useReducedMotion } from "react-native-reanimated";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Tocable from "@/components/ui/Tocable";
import { useNotificaciones } from "@/features/notificaciones/NotificacionesProvider";
import { useAppTheme } from "@/theme/ThemeProvider";
import { PreferenciaTema } from "@/theme/preferenciaTema";
import { COLORES } from "@/theme/paleta";
import { ANCHO_PANEL_ANCHO } from "./anchosPanel";

type Props = {
  visible: boolean;
  onCerrar: () => void;
  // Sin sesión abierta no se muestra "Cerrar sesión"
  onSalir?: () => void;
  // Botón "Opciones" del panel (cabecera a todo el ancho): en la web ancha abre flotante
  flotanteEnEscritorio?: boolean;
};

type Opcion = {
  icono: ComponentProps<typeof Ionicons>["name"];
  texto: string;
  ayuda: string;
  color?: string;
  onPress: () => void;
};

const TEMAS: { valor: PreferenciaTema; texto: string }[] = [
  { valor: "sistema", texto: "Predeterminado del sistema" },
  { valor: "claro", texto: "Siempre claro" },
  { valor: "oscuro", texto: "Siempre oscuro" },
];

// Alto de la barra del panel: el menú flotante abre justo debajo
const ALTO_CABECERA = 56;
const DURACION_MS = 160;
const TOPE_FLOTANTE = ALTO_CABECERA + 4;
const MARGEN_FLOTANTE = 12;

// Opciones de la cabecera: una hoja que sube desde abajo. En el panel, en la web ancha (el mismo
// ancho en que muestra el menú lateral), es un menú flotante de 240 px bajo el botón, arriba a la
// derecha.
export default function MenuCabecera({ visible, onCerrar, onSalir, flotanteEnEscritorio = false }: Props) {
  const { colors, esOscuro, preferencia, elegirTema } = useAppTheme();
  const [verTemas, setVerTemas] = useState(false);
  const { bottom } = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const flotante = flotanteEnEscritorio && Platform.OS === "web" && width >= ANCHO_PANEL_ANCHO;
  // Sin animación si el sistema pide reducir movimiento
  const reducirMovimiento = useReducedMotion();
  const { push } = useRouter();
  const notificaciones = useNotificaciones();

  const opciones: Opcion[] = [
    {
      icono: esOscuro ? "moon-outline" : "sunny-outline",
      texto: "Tema",
      ayuda: verTemas ? "Oculta las opciones de tema" : "Muestra las opciones de tema",
      onPress: () => setVerTemas(!verTemas),
    },
    ...(notificaciones.visible
      ? [
          {
            icono: notificaciones.activas
              ? ("notifications-outline" as const)
              : ("notifications-off-outline" as const),
            texto: !notificaciones.disponibles
              ? "Las notificaciones requieren la app instalada"
              : notificaciones.activas
                ? "Notificaciones: activadas"
                : "Notificaciones: desactivadas",
            ayuda: !notificaciones.disponibles
              ? "Las notificaciones no funcionan en Expo Go, solo en la app instalada"
              : notificaciones.activas
                ? "Desactiva los avisos de citas en este celular"
                : "Activa los avisos de citas en este celular",
            onPress: () => {
              onCerrar();
              notificaciones.alternar();
            },
          },
        ]
      : []),
    {
      icono: "help-circle-outline",
      texto: "Ayuda",
      ayuda: "Abre PQRS, contacto del desarrollador y datos de la app",
      onPress: () => {
        onCerrar();
        push("/ayuda");
      },
    },
  ];
  if (onSalir) {
    opciones.push({
      icono: "log-out-outline",
      texto: "Cerrar sesión",
      ayuda: "Pide confirmación y sale de tu cuenta en este celular",
      color: colors.error,
      onPress: () => {
        onCerrar();
        onSalir();
      },
    });
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType={flotante ? "none" : "slide"}
      onRequestClose={onCerrar}
      aria-label="Menú"
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cerrar menú"
        accessibilityHint="Vuelve a la pantalla"
        style={flotante ? styles.fondoFlotante : styles.fondo}
        onPress={onCerrar}
      />
      <Animated.View
        entering={flotante && !reducirMovimiento ? FadeIn.duration(DURACION_MS) : undefined}
        style={[
          flotante ? styles.flotante : styles.hoja,
          {
            backgroundColor: colors.cardBg,
            borderColor: colors.cardBorder,
            paddingBottom: flotante ? 6 : 12 + bottom,
          },
          // En una ventana baja el flotante no pasa del borde inferior; las opciones hacen scroll
          flotante && { maxHeight: height - TOPE_FLOTANTE - MARGEN_FLOTANTE },
        ]}
      >
        {flotante ? null : <View style={[styles.asa, { backgroundColor: colors.cardBorder }]} />}
        <Text style={[styles.titulo, { color: colors.textSecondary }]}>MENÚ</Text>
        <ScrollView style={styles.opciones}>
        {opciones.map((o) => (
          <View key={o.texto}>
          <Tocable
            accessibilityRole="button"
            accessibilityLabel={o.texto}
            accessibilityHint={o.ayuda}
            style={styles.opcion}
            onPress={o.onPress}
          >
            <Ionicons name={o.icono} size={22} color={o.color ?? colors.primaryText} />
            <Text style={[styles.textoOpcion, { color: o.color ?? colors.textPrimary }]}>
              {o.texto}
            </Text>
            {o.texto === "Tema" ? (
              <Ionicons
                name={verTemas ? "chevron-up" : "chevron-down"}
                size={18}
                color={colors.textSecondary}
              />
            ) : null}
          </Tocable>
          {o.texto === "Tema" && verTemas
            ? TEMAS.map((t) => (
                <Tocable
                  key={t.valor}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: preferencia === t.valor }}
                  accessibilityLabel={t.texto}
                  accessibilityHint="Cambia el tema de la app y lo guarda en este celular"
                  style={styles.tema}
                  onPress={() => {
                    elegirTema(t.valor);
                    onCerrar();
                  }}
                >
                  <Ionicons
                    name={preferencia === t.valor ? "radio-button-on" : "radio-button-off"}
                    size={22}
                    color={colors.primaryText}
                  />
                  <Text style={[styles.textoTema, { color: colors.textPrimary }]}>{t.texto}</Text>
                </Tocable>
              ))
            : null}
          </View>
        ))}
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: COLORES.velo },
  // Flotante: el fondo no se oscurece, pero tocar fuera igual cierra el menú
  fondoFlotante: { ...StyleSheet.absoluteFill },
  flotante: {
    position: "absolute",
    top: TOPE_FLOTANTE,
    right: 12,
    width: 240,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingTop: 8,
    boxShadow: "0 8px 24px rgba(0, 0, 0, 0.18)",
  },
  // Sin crecer: conserva el alto del contenido y solo se encoge si no cabe
  opciones: { flexGrow: 0, flexShrink: 1 },
  hoja: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  asa: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, marginBottom: 8 },
  titulo: { fontSize: 12, fontWeight: "bold", letterSpacing: 1, marginBottom: 4 },
  opcion: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 52 },
  textoOpcion: { fontSize: 16, fontWeight: "600", flex: 1 },
  tema: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 48, paddingLeft: 36 },
  textoTema: { fontSize: 15 },
});
