import FotoImagen from "@/components/ui/FotoImagen";
import { enlacePublicoDe } from "@/config/app";
import { obtenerPerfilPublico, PerfilPublico } from "@/features/negocio/api";
import { registrarCausa } from "@/services/api/errores";
import { useAppTheme } from "@/theme/ThemeProvider";
import { mostrarAvisoFlotante } from "@/utils/avisoFlotante";
import { avisar } from "@/utils/dialogos";
import { resumenHorario, textoDiasAtencion } from "@/utils/formato";
import { paisDeNegocio, textoUbicacion } from "@/utils/paisNegocio";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { ComponentProps, useEffect, useState } from "react";
import {
  Linking,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";

// Qué hace cada botón, para el lector de pantalla
const AYUDAS: Record<string, string> = {
  Copiar: "Copia el código del negocio",
  Compartir: "Comparte el enlace del negocio por otra app",
  "Cómo llegar": "Abre el mapa con la ubicación del negocio",
  "Contactar por WhatsApp": "Abre un chat de WhatsApp con el negocio",
  "Cambiar de negocio":
    "Vuelve a la pantalla para escribir el código de otro negocio",
};

type Props = {
  codigo: string;
  // Solo para invitados que entraron con un código escrito
  onCambiarNegocio?: () => void;
};

// Tarjeta con la foto y los datos del negocio que ve el cliente
export default function InfoNegocio({ codigo, onCambiarNegocio }: Props) {
  const { colors } = useAppTheme();
  const [perfil, setPerfil] = useState<PerfilPublico | null>(null);

  useEffect(() => {
    let vigente = true;
    obtenerPerfilPublico(codigo)
      .then((p) => vigente && setPerfil(p))
      // Sin perfil se puede reservar igual: la tarjeta simplemente no aparece
      .catch((error) => registrarCausa("Perfil del negocio", error));
    return () => {
      vigente = false;
    };
  }, [codigo]);

  const cambiarNegocio = onCambiarNegocio ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Cambiar de negocio"
      accessibilityHint={AYUDAS["Cambiar de negocio"]}
      onPress={onCambiarNegocio}
      style={({ pressed }) => [styles.enlace, pressed && styles.presionado]}
    >
      <Ionicons name="swap-horizontal" size={16} color={colors.textSecondary} />
      <Text style={[styles.textoEnlace, { color: colors.textSecondary }]}>
        Cambiar de negocio
      </Text>
    </Pressable>
  ) : null;

  // Sin perfil se puede reservar igual; solo queda la opción de cambiar de negocio
  if (!perfil) return cambiarNegocio;

  const ubicacion = textoUbicacion(
    [perfil.direccion, perfil.ciudad, perfil.departamento],
    paisDeNegocio(perfil),
  );
  const horario = perfil.horario?.length
    ? resumenHorario(perfil.horario) || null
    : perfil.horarioApertura && perfil.horarioCierre
      ? `${perfil.diasAtencion?.length ? `${textoDiasAtencion(perfil.diasAtencion)} · ` : ""}${perfil.horarioApertura} a ${perfil.horarioCierre}`
      : null;

  const copiarCodigo = async () => {
    try {
      await Clipboard.setStringAsync(perfil.codigoAcceso);
      mostrarAvisoFlotante("Copiado");
    } catch (error) {
      registrarCausa("Copiar código", error);
      avisar(
        "No se pudo copiar",
        "Intenta de nuevo o anota el código.",
        "error",
      );
    }
  };

  const compartirCodigo = async () => {
    try {
      await Share.share({
        message: `Reserva tu cita en ${perfil.nombre}: ${enlacePublicoDe(perfil.codigoAcceso)}`,
      });
    } catch (error) {
      registrarCausa("Compartir código", error);
      avisar(
        "No se pudo compartir",
        "Intenta de nuevo o copia el código.",
        "error",
      );
    }
  };

  const comoLlegar = async () => {
    if (!perfil.googleMapsUrl) return;
    try {
      await Linking.openURL(perfil.googleMapsUrl);
    } catch (error) {
      registrarCausa("Cómo llegar", error);
      avisar(
        "No se pudo abrir el mapa",
        "Revisa que tengas Google Maps o un navegador.",
        "error",
      );
    }
  };

  const contactarWhatsApp = async () => {
    if (!perfil.whatsappUrl) return;
    try {
      await Linking.openURL(perfil.whatsappUrl);
    } catch (error) {
      registrarCausa("Contactar por WhatsApp", error);
      avisar(
        "No se pudo abrir WhatsApp",
        "Revisa que tengas WhatsApp o un navegador.",
        "error",
      );
    }
  };

  const boton = (
    icono: ComponentProps<typeof Ionicons>["name"],
    texto: string,
    onPress: () => void,
    soloIcono = false,
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={texto}
      accessibilityHint={AYUDAS[texto]}
      onPress={onPress}
      style={({ pressed }) => [
        styles.boton,
        soloIcono && styles.botonIcono,
        { borderColor: colors.cardBorder },
        pressed && styles.presionado,
      ]}
    >
      <Ionicons name={icono} size={16} color={colors.textPrimary} />
      {!soloIcono && (
        <Text style={[styles.textoBoton, { color: colors.textPrimary }]}>
          {texto}
        </Text>
      )}
    </Pressable>
  );

  const dato = (
    icono: ComponentProps<typeof Ionicons>["name"],
    texto: string | null,
  ) =>
    texto ? (
      <View style={styles.dato}>
        <Ionicons name={icono} size={14} color={colors.primaryText} />
        <Text style={[styles.textoDato, { color: colors.textSecondary }]}>
          {texto}
        </Text>
      </View>
    ) : null;

  return (
    <View
      style={[
        styles.tarjeta,
        { backgroundColor: colors.cardBg, borderColor: colors.cardBorder },
      ]}
    >
      {perfil.fotoUrl ? (
        <FotoImagen
          uri={perfil.fotoUrl}
          style={styles.foto}
          accessibilityLabel={`Foto de ${perfil.nombre}`}
        />
      ) : null}
      <View style={styles.cuerpo}>
        <Text style={[styles.nombre, { color: colors.textPrimary }]}>
          {perfil.nombre}
        </Text>
        {perfil.categoria ? (
          <Text style={[styles.categoria, { color: colors.primaryText }]}>
            {perfil.categoria}
          </Text>
        ) : null}
        {dato("location-outline", ubicacion || null)}
        {dato("time-outline", horario)}

        <View style={[styles.codigo, { borderColor: colors.cardBorder }]}>
          <View style={styles.filaCodigo}>
            <Text
              style={[
                styles.textoCodigo,
                { color: colors.textSecondary, flex: 1 },
              ]}
            >
              Código del negocio:{" "}
              <Text style={[styles.valorCodigo, { color: colors.textPrimary }]}>
                {perfil.codigoAcceso}
              </Text>
            </Text>
            <View style={[styles.botones, { flexShrink: 0 }]}>
              {boton("copy-outline", "Copiar", copiarCodigo, true)}
              {boton(
                "share-social-outline",
                "Compartir",
                compartirCodigo,
                true,
              )}
            </View>
          </View>
        </View>

        {perfil.googleMapsUrl ? (
          <View style={styles.botones}>
            {boton("navigate-outline", "Cómo llegar", comoLlegar)}
          </View>
        ) : null}
        {/* Solo si el negocio configuró su WhatsApp de contacto */}
        {perfil.whatsappUrl ? (
          <View style={styles.botones}>
            {boton(
              "logo-whatsapp",
              "Contactar por WhatsApp",
              contactarWhatsApp,
            )}
          </View>
        ) : null}
        {cambiarNegocio}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tarjeta: {
    borderWidth: 1,
    borderRadius: 10,
    overflow: "hidden",
    marginTop: 10,
  },
  filaCodigo: { flexDirection: "row", alignItems: "center", gap: 10 },
  botonIcono: {
    flex: 0,
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: 44,
    width: 44,
    paddingHorizontal: 0,
  },
  foto: { width: "100%", aspectRatio: 3 },
  cuerpo: { padding: 14, gap: 4 },
  nombre: { fontSize: 16, fontWeight: "bold" },
  categoria: { fontSize: 12, fontWeight: "600", marginBottom: 4 },
  dato: { flexDirection: "row", alignItems: "center", gap: 6 },
  textoDato: { fontSize: 12, flex: 1 },
  codigo: { borderTopWidth: 1, marginTop: 8, paddingTop: 10, gap: 8 },
  textoCodigo: { fontSize: 13 },
  valorCodigo: { fontWeight: "bold", letterSpacing: 1 },
  botones: { flexDirection: "row", gap: 10 },
  boton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 8,
    minHeight: 44,
    marginTop: 2,
  },
  presionado: { opacity: 0.7 },
  textoBoton: { fontSize: 13, fontWeight: "bold" },
  enlace: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 44,
    marginTop: 4,
  },
  textoEnlace: {
    fontSize: 13,
    fontWeight: "bold",
    textDecorationLine: "underline",
  },
});
