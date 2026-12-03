import { ComponentRef, ReactNode, useRef } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { ANCHO_PANEL_ANCHO } from "@/components/layout/anchosPanel";
import Boton from "@/components/ui/Boton";
import VentanaFormulario from "@/components/ui/VentanaFormulario";
import { useFocoAlAbrir } from "@/hooks/useFocoAlAbrir";
import { useAppTheme } from "@/theme/ThemeProvider";
import { COLORES } from "@/theme/paleta";
import { useCelular } from "../useCelular";
import { hayOtraVentana, useEscapeCierra } from "@/hooks/useEscapeCierra";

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
  // Segundo botón (por defecto CANCELAR, que cierra). Ej. VOLVER a un paso anterior
  textoCancelar?: string;
  ayudaCancelar?: string;
  onCancelar?: () => void;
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
  textoCancelar = "CANCELAR",
  ayudaCancelar = "Cierra la ventana sin hacer cambios",
  onCancelar,
  children,
}: Props) {
  const { colors } = useAppTheme();
  // Al abrir, el foco va al primer campo (no al fondo "Cerrar ventana"); sin campos, al título.
  // La vuelta del foco al botón que la abrió la maneja el Modal.
  const refCampos = useRef<ComponentRef<typeof View>>(null);
  const refTitulo = useFocoAlAbrir(true, refCampos);
  const celular = useCelular();

  // Escape la cierra también con el foco en un campo (ver useEscapeCierra)
  useEscapeCierra(!enviando, onCerrar, refCampos);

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
        titulo={textoCancelar}
        ayuda={ayudaCancelar}
        variante="secundario"
        deshabilitado={enviando}
        onPress={onCancelar ?? onCerrar}
      />
    </>
  );

  // Escape del Modal (react-native-web): con otra ventana encima (la lista de un Desplegable, que aún
  // está en la página mientras se cierra) no cierra esta; así Escape cierra solo la lista.
  const alPedirCierre = () => {
    if (hayOtraVentana()) return;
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
