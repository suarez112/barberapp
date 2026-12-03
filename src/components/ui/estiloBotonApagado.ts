import type { TextStyle, ViewStyle } from "react-native";
import type { Paleta } from "@/theme/paleta";

// Boton deshabilitado que no parezca activo. Boton solo baja la opacidad, y un botón amarillo a
// medias sigue pareciendo tocable: con esto queda gris plano (fondo y borde del tema, texto
// apagado) y en la web con el cursor de "no permitido". Se pasa a `style` y `textStyle` de Boton
// (que los aplica al final); con `apagado` en false no cambia nada.
export const fondoBotonApagado = (colors: Paleta, apagado: boolean): ViewStyle | undefined =>
  apagado
    ? ({
        backgroundColor: colors.cardBorder,
        borderColor: colors.cardBorder,
        opacity: 1,
        cursor: "not-allowed",
      } as ViewStyle)
    : undefined;

export const textoBotonApagado = (colors: Paleta, apagado: boolean): TextStyle | undefined =>
  apagado ? { color: colors.apagadoTexto } : undefined;
