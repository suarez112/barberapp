import { useWindowDimensions } from "react-native";
import { ANCHO_PANEL_ANCHO } from "@/components/layout/anchosPanel";

// Margen lateral del contenido en el celular (PanelSuperadmin)
export const MARGEN_CELULAR = 16;

// Superadmin en modo celular: ventana más angosta que el panel ancho de Admin (980 px).
// Desde ese ancho todo se ve como en el computador.
export function useCelular() {
  const { width } = useWindowDimensions();
  return width < ANCHO_PANEL_ANCHO;
}
