import { Linking } from "react-native";
import { avisar } from "./dialogos";
import { numeroParaWhatsApp } from "./numeroWhatsApp";

export { numeroParaWhatsApp };

export const abrirWhatsApp = async (
  telefono: string | null | undefined,
  indicativo: string | null | undefined,
  indicativoNegocio: string,
) => {
  const numero = numeroParaWhatsApp(telefono, indicativo, indicativoNegocio);
  if (!numero) {
    avisar(
      "Sin número disponible",
      "Este cliente no tiene un número de teléfono válido registrado.",
    );
    return;
  }
  try {
    await Linking.openURL(`https://wa.me/${numero}`);
  } catch (error) {
    console.error("Error al abrir WhatsApp:", error);
    avisar("No se pudo abrir WhatsApp", "Verifica que esté instalado.", "error");
  }
};
