import FotoBarbero from "@/components/FotoBarbero";
import Boton from "@/components/ui/Boton";
import { estilosTexto } from "@/components/ui/estilosTexto";
import TarjetaFila from "@/components/ui/TarjetaFila";
import { useAppTheme } from "@/theme/ThemeProvider";
import { StyleSheet, Text, View } from "react-native";
import { ProfesionalPendiente } from "./api";
import { etiquetaPendiente, pagoFallido, textoMontoPendiente, tituloBotonPago } from "./pendientes";

type Props = {
  profesional: ProfesionalPendiente;
  pagosEnApp: boolean;
  // Una acción de este integrante en curso: los botones quedan deshabilitados
  ocupado: boolean;
  onPagar: () => void;
  onCancelar: () => void;
};

// Integrante pendiente de pago: sin editar ni retirar; solo pagar (o reintentar) y cancelar la invitación.
// En el celular no se habla de dinero: sin monto ni botón de pago.
export default function TarjetaPendiente({ profesional: p, pagosEnApp, ocupado, onPagar, onCancelar }: Props) {
  const { colors } = useAppTheme();
  const etiqueta = etiquetaPendiente(p.pago, pagosEnApp);
  const colorEtiqueta = pagosEnApp && pagoFallido(p.pago) ? colors.peligroTexto : colors.avisoTexto;

  return (
    <TarjetaFila>
      <View style={styles.flex}>
        <FotoBarbero nombre={p.nombre} foto={p.foto} color={colors.textSecondary} />
        <Text style={[estilosTexto.titulo, { color: colors.textPrimary }]}>{p.nombre}</Text>
        <Text style={[styles.etiqueta, { color: colorEtiqueta, borderColor: colorEtiqueta }]}>{etiqueta}</Text>
        {pagosEnApp ? (
          <Text style={[estilosTexto.subtitulo, { color: colors.textPrimary }]}>{textoMontoPendiente(p.pago)}</Text>
        ) : null}
        <Text style={[estilosTexto.subtitulo, { color: colors.textSecondary }]}>
          {pagosEnApp
            ? "Quedará activo cuando se confirme el pago. Mientras tanto no puede entrar ni recibir citas."
            : "Quedará activo cuando se complete desde la versión web. Mientras tanto no puede entrar ni recibir citas."}
        </Text>
        {p.usuario ? (
          <Text style={[styles.usuario, { color: colors.textSecondary }]}>Usuario: {p.usuario}</Text>
        ) : null}
        <View style={styles.botones}>
          {pagosEnApp ? (
            <Boton
              titulo={tituloBotonPago(p.pago)}
              etiqueta={`${tituloBotonPago(p.pago) === "PAGAR" ? "Pagar" : "Reintentar el pago de"} ${p.nombre}`}
              ayuda="Te lleva a la pasarela de pago; al aprobarse, el integrante queda activo"
              deshabilitado={ocupado}
              onPress={onPagar}
              style={styles.boton}
            />
          ) : null}
          <Boton
            titulo="CANCELAR INVITACIÓN"
            etiqueta={`Cancelar la invitación de ${p.nombre}`}
            ayuda="Pide confirmación antes de cancelarla; libera su usuario y su lugar"
            variante="secundario"
            deshabilitado={ocupado}
            onPress={onCancelar}
            style={styles.boton}
          />
        </View>
      </View>
    </TarjetaFila>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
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
  usuario: { fontSize: 12, marginTop: 2 },
  botones: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  boton: { flexGrow: 1 },
});
