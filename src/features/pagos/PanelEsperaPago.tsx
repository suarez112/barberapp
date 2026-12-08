import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import Boton from "@/components/ui/Boton";
import VentanaFormulario from "@/components/ui/VentanaFormulario";
import { useAppTheme } from "@/theme/ThemeProvider";
import { EsperaPago } from "./useEsperaPago";

type Textos = { titulo: string; mensaje: string };

type Props = {
  espera: EsperaPago | null;
  // Qué decir cuando el pago se aprueba o se rechaza
  aprobado: Textos;
  rechazado: Textos;
  onVerificar: () => void;
  // Cierra el panel (y cancela la espera si sigue)
  onCerrar: () => void;
  // Vuelve a intentar el pago tras un rechazo (sin ella no se ofrece)
  onReintentar?: () => void;
};

// Panel de la pestaña original mientras se paga en la pestaña de Wompi
export default function PanelEsperaPago({ espera, aprobado, rechazado, onVerificar, onCerrar, onReintentar }: Props) {
  const { colors } = useAppTheme();
  const estado = espera?.estado;
  const sigue = estado === "esperando" || estado === "pausada" || estado === "agotado";

  const contenido = () => {
    if (estado === "aprobado" || estado === "rechazado") {
      const textos = estado === "aprobado" ? aprobado : rechazado;
      return (
        <View>
          <Text
            accessibilityLiveRegion="polite"
            style={[styles.estado, { color: estado === "aprobado" ? colors.exitoTexto : colors.peligroTexto }]}
          >
            {textos.titulo}
          </Text>
          <Text style={[styles.texto, { color: colors.textPrimary }]}>{textos.mensaje}</Text>
          <View style={styles.botones}>
            {estado === "rechazado" && onReintentar ? (
              <Boton
                titulo="REINTENTAR"
                ayuda="Abre otra vez la pasarela de pago en una pestaña nueva"
                onPress={onReintentar}
                style={styles.boton}
              />
            ) : null}
            <Boton
              titulo={estado === "aprobado" ? "LISTO" : "CERRAR"}
              ayuda="Cierra este panel"
              variante={estado === "aprobado" ? "primario" : "secundario"}
              onPress={onCerrar}
              style={styles.boton}
            />
          </View>
        </View>
      );
    }

    const mensaje =
      estado === "pausada"
        ? "Hicimos muchas consultas seguidas. Espera unos minutos y pulsa «Ya pagué, verificar»."
        : estado === "agotado"
          ? "No recibimos la confirmación del pago. Si ya pagaste, verifica de nuevo; si no, puedes pagar más tarde."
          : "Cuando termines de pagar, vuelve a esta pestaña: aquí verás el resultado.";
    return (
      <View>
        <Text accessibilityLiveRegion="polite" style={[styles.estado, { color: colors.textPrimary }]}>
          {estado === "esperando" ? "Se abrió Wompi en otra pestaña. Esperando tu pago…" : "Esperando tu pago"}
        </Text>
        {estado === "esperando" ? (
          <ActivityIndicator accessibilityLabel="Esperando tu pago" color={colors.primaryText} style={styles.cargando} />
        ) : null}
        <Text style={[styles.texto, { color: colors.textSecondary }]}>{mensaje}</Text>
        <View style={styles.botones}>
          <Boton
            titulo="YA PAGUÉ, VERIFICAR"
            ayuda="Consulta ahora el estado de tu pago"
            onPress={onVerificar}
            style={styles.boton}
          />
          <Boton
            titulo="CANCELAR ESPERA"
            ayuda="Deja de esperar el pago en esta pestaña; si pagaste, el estado se ve al volver a la lista"
            variante="secundario"
            onPress={onCerrar}
            style={styles.boton}
          />
        </View>
      </View>
    );
  };

  return (
    <VentanaFormulario
      visible={!!espera}
      titulo={sigue ? "Pago en otra pestaña" : "Resultado del pago"}
      onCerrar={onCerrar}
    >
      {contenido()}
    </VentanaFormulario>
  );
}

const styles = StyleSheet.create({
  estado: { fontSize: 18, fontWeight: "bold", marginBottom: 8 },
  texto: { fontSize: 14, marginBottom: 12 },
  cargando: { marginVertical: 12 },
  botones: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  boton: { flexGrow: 1 },
});
