import { StyleSheet, Text } from "react-native";
import { useAppTheme } from "@/theme/ThemeProvider";
import { numeroParaWhatsApp } from "@/utils/whatsapp";

// Espacio invisible (ancho cero): permite cortar la línea ahí
const CORTE = String.fromCharCode(0x200b);

type Props = {
  tipo: "correo" | "whatsapp";
  // El correo o el teléfono; sin dato se muestra "—" y no hay enlace
  valor: string | null | undefined;
  // A quién se le escribe (para el nombre accesible)
  nombre: string;
  // Enlace ya armado por el backend (ej. contacto.whatsappUrl); si viene, se usa tal cual
  href?: string | null;
  // Celular: un correo largo se parte en varias líneas en vez de salirse del borde
  partir?: boolean;
};

// Enlace de contacto del panel (solo web): abre el correo (mailto:) o WhatsApp (wa.me; sin
// enlace del backend y sin indicativo se usa +57, la plataforma) en una pestaña nueva. Área de 44 px de alto.
export default function EnlaceContacto({ tipo, valor, nombre, href: hrefListo, partir = false }: Props) {
  const { colors } = useAppTheme();
  const limpio = valor?.trim() ?? "";
  const numero = tipo === "whatsapp" ? numeroParaWhatsApp(limpio, null, "57") : null;
  const href = hrefListo?.trim()
    ? hrefListo.trim()
    : tipo === "correo" ? (limpio ? `mailto:${limpio}` : null) : numero ? `https://wa.me/${numero}` : null;

  if (!href || !limpio) {
    return <Text style={[styles.texto, { color: colors.textPrimary }]}>—</Text>;
  }
  return (
    <Text
      role="link"
      // react-native-web convierte el Text con href en un <a> (props solo de la web)
      {...({ href, hrefAttrs: { target: "_blank", rel: "noopener noreferrer" } } as object)}
      aria-label={tipo === "correo" ? `Escribir un correo a ${nombre}` : `Escribir por WhatsApp a ${nombre}`}
      accessibilityHint="Se abre en una pestaña nueva"
      style={[styles.texto, styles.enlace, partir && styles.partir, { color: colors.primaryText }]}
    >
      {/* Al partir, se puede cortar después de "@" y de cada punto (espacio invisible): el enlace no cambia */}
      {partir ? limpio.replace(/([@.])/g, `$1${CORTE}`) : limpio}
    </Text>
  );
}

const styles = StyleSheet.create({
  texto: { fontSize: 14, fontWeight: "600", flexShrink: 1, textAlign: "right" },
  // 12 + 20 + 12 = 44 px de alto para tocar o hacer clic
  enlace: { paddingVertical: 12, lineHeight: 20, textDecorationLine: "underline" },
  partir: { overflowWrap: "anywhere" } as object,
});
