import Boton from "@/components/ui/Boton";
import { estilosTexto } from "@/components/ui/estilosTexto";
import { useAppTheme } from "@/theme/ThemeProvider";
import { StyleSheet, Text, View } from "react-native";
import { etiquetaAtencion, PagoPendiente, pagoFallido, textoMontoPendiente, tituloBotonPago } from "./pendientes";

type Props = {
  nombre: string;
  // "Tú" en la tarjeta de la cuenta de administración
  esYo?: boolean;
  pago: PagoPendiente;
  pagosEnApp: boolean;
  // Una acción en curso: los botones quedan deshabilitados
  ocupado: boolean;
  onPagar: () => void;
  onCancelar: () => void;
};

// Dentro de la tarjeta de alguien del equipo que pidió atender clientes y espera el pago de ese cargo: sigue
// activo (entra y administra), pero no atiende. En el celular no se habla de dinero: sin monto ni botón de pago.
export default function AtencionPendiente({ nombre, esYo, pago, pagosEnApp, ocupado, onPagar, onCancelar }: Props) {
  const { colors } = useAppTheme();
  const color = pagosEnApp && pagoFallido(pago) ? colors.peligroTexto : colors.avisoTexto;
  const titulo = tituloBotonPago(pago);
  const sujeto = esYo ? "Empezarás" : "Empezará";

  return (
    <View>
      <Text style={[styles.etiqueta, { color, borderColor: color }]}>{etiquetaAtencion(pago, pagosEnApp)}</Text>
      {pagosEnApp ? (
        <Text style={[estilosTexto.subtitulo, { color: colors.textPrimary }]}>{textoMontoPendiente(pago)}</Text>
      ) : null}
      <Text style={[estilosTexto.subtitulo, { color: colors.textSecondary }]}>
        {pagosEnApp
          ? `${sujeto} a atender clientes cuando se confirme el pago.`
          : `${sujeto} a atender clientes cuando se complete desde la versión web.`}
      </Text>
      <View style={styles.botones}>
        {pagosEnApp ? (
          <Boton
            titulo={titulo}
            etiqueta={`${titulo === "PAGAR" ? "Pagar" : "Reintentar pagar"} el cargo para ${esYo ? "atender clientes" : `que ${nombre} atienda clientes`}`}
            ayuda="Te lleva a la pasarela de pago; al aprobarse, empieza a atender clientes"
            deshabilitado={ocupado}
            onPress={onPagar}
            style={styles.boton}
          />
        ) : null}
        <Boton
          titulo="CANCELAR"
          etiqueta={esYo ? "Cancelar el pago para atender clientes" : `Cancelar el pago para que ${nombre} atienda clientes`}
          ayuda="Pide confirmación; sigue en el equipo sin atender clientes"
          variante="secundario"
          deshabilitado={ocupado}
          onPress={onCancelar}
          style={styles.boton}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  etiqueta: {
    alignSelf: "flex-start",
    fontSize: 12,
    fontWeight: "bold",
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginVertical: 4,
  },
  botones: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  boton: { flexGrow: 1 },
});
