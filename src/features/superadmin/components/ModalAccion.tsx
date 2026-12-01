import { ComponentRef, ReactNode, useEffect, useRef } from "react";
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { ANCHO_PANEL_ANCHO } from "@/components/layout/anchosPanel";
import Boton from "@/components/ui/Boton";
import VentanaFormulario from "@/components/ui/VentanaFormulario";
import { useFocoAlAbrir } from "@/hooks/useFocoAlAbrir";
import { useAppTheme } from "@/theme/ThemeProvider";
import { COLORES } from "@/theme/paleta";
import { useCelular } from "../useCelular";

type Props = {
  titulo: string;
  descripcion?: string;
  textoConfirmar: string;
  ayudaConfirmar: string;
  destructivo?: boolean;
  enviando: boolean;
  // El botón de confirmar sigue apagado hasta completar lo obligatorio
  bloqueado?: boolean;
  // Error del servidor que se muestra dentro de la ventana, encima de los botones
  error?: string | null;
  onConfirmar: () => void;
  onCerrar: () => void;
  children: ReactNode;
};

// Ventana para una acción con campos (plan, días, motivo...): centrada desde 980 px; en el celular,
// hoja desde abajo (VentanaFormulario, como los formularios de Admin) de hasta el 70 % del alto,
// con scroll interno, X de 44 px, Escape y el foco en el primer campo, y sobre el teclado.
export default function ModalAccion({
  titulo,
  descripcion,
  textoConfirmar,
  ayudaConfirmar,
  destructivo = false,
  enviando,
  bloqueado = false,
  error = null,
  onConfirmar,
  onCerrar,
  children,
}: Props) {
  const { colors } = useAppTheme();
  // Al abrir, el foco va al primer campo (no al fondo "Cerrar ventana"); sin campos, al título.
  // Escape y la vuelta del foco al botón que la abrió las maneja el Modal: no cambian.
  const refCampos = useRef<ComponentRef<typeof View>>(null);
  const refTitulo = useFocoAlAbrir(true, refCampos);
  const celular = useCelular();

  // Escape cierra la ventana también con el foco en un campo: el campo de react-native-web detiene la
  // tecla y el Modal no siempre la recibe. Se escucha en captura, antes de que el campo la detenga. Solo si ESTA es la única ventana abierta: con
  // la lista de un Desplegable (u otro aviso) encima, Escape cierra primero esa. Al pulsar y no al
  // soltar: al soltar, la lista ya se cerró y esta ventana vuelve a quedar sola.
  const cerrarRef = useRef(onCerrar);
  useEffect(() => {
    cerrarRef.current = onCerrar;
  });
  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined" || enviando) return;
    const alPulsar = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const caja = refCampos.current as unknown as HTMLElement | null;
      const dialogo = caja?.closest('[aria-modal="true"]');
      const abiertos = document.querySelectorAll('[aria-modal="true"]');
      if (dialogo && abiertos.length === 1 && abiertos[0] === dialogo) cerrarRef.current();
    };
    document.addEventListener("keydown", alPulsar, true);
    return () => document.removeEventListener("keydown", alPulsar, true);
  }, [enviando]);

  const avisoError = error ? (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
      style={[styles.error, { borderColor: colors.error, backgroundColor: colors.inputBg }]}
    >
      <Text style={[styles.textoError, { color: colors.error }]}>{error}</Text>
    </View>
  ) : null;
  const botones = (
    <>
      <Boton
        titulo={enviando ? "ENVIANDO..." : textoConfirmar}
        ayuda={ayudaConfirmar}
        variante={destructivo ? "peligro" : "primario"}
        deshabilitado={enviando || bloqueado}
        onPress={onConfirmar}
        style={styles.confirmar}
      />
      <Boton
        titulo="CANCELAR"
        ayuda="Cierra la ventana sin hacer cambios"
        variante="secundario"
        deshabilitado={enviando}
        onPress={onCerrar}
      />
    </>
  );

  // Escape del Modal (react-native-web): con otra ventana encima (la lista de un Desplegable, que aún
  // está en la página mientras se cierra) no cierra esta; así Escape cierra solo la lista.
  const alPedirCierre = () => {
    if (Platform.OS === "web" && typeof document !== "undefined" && document.querySelectorAll('[aria-modal="true"]').length > 1) return;
    onCerrar();
  };

  if (celular) {
    return (
      <VentanaFormulario
        visible
        titulo={titulo}
        descripcion={descripcion}
        onCerrar={alPedirCierre}
        ocupado={enviando}
        anchoCentrada={ANCHO_PANEL_ANCHO}
        altoMaximoHoja="70%"
        sobreTecladoWeb
      >
        <View ref={refCampos}>{children}</View>
        {avisoError}
        {botones}
      </VentanaFormulario>
    );
  }

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={enviando ? undefined : alPedirCierre}
      // En la web el Modal es el elemento con role="dialog": su nombre accesible es el título
      aria-label={titulo}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cerrar ventana"
        accessibilityHint="Cancela la acción"
        disabled={enviando}
        style={styles.fondo}
        onPress={onCerrar}
      />
      <View pointerEvents="box-none" style={styles.centro}>
        <View style={[styles.tarjeta, { backgroundColor: colors.cardBg, borderColor: colors.cardBorder }]}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text ref={refTitulo} accessibilityRole="header" style={[styles.titulo, { color: colors.textPrimary }]}>
              {titulo}
            </Text>
            {descripcion ? (
              <Text style={[styles.descripcion, { color: colors.textSecondary }]}>{descripcion}</Text>
            ) : null}
            <View ref={refCampos}>{children}</View>
            {avisoError}
            {botones}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fondo: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: COLORES.velo },
  centro: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  tarjeta: { width: "100%", maxWidth: 480, maxHeight: "90%", borderWidth: 1, borderRadius: 12, padding: 24 },
  titulo: { fontSize: 20, fontWeight: "bold", marginBottom: 6 },
  descripcion: { fontSize: 14, lineHeight: 20, marginBottom: 12 },
  confirmar: { marginTop: 16 },
  error: { borderWidth: 1, borderRadius: 10, padding: 12, marginTop: 12 },
  textoError: { fontSize: 14, lineHeight: 20 },
});
