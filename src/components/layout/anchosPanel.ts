import { Platform, useWindowDimensions } from "react-native";

// Anchos (web) del panel del negocio. Aparte de PanelAdaptable para que MenuCabecera los use
// sin importar PanelAdaptable (que a su vez importa MenuCabecera).

// Punto de corte celular / computador. Desde este ancho el menú lateral queda fijo y las listas
// del Desplegable se abren pegadas al campo; entre ANCHO_MEDIO y este, el menú se abre con ☰;
// por debajo (y en Android/iOS) el panel conserva la vista de celular.
export const ANCHO_PANEL_ANCHO = 980;
export const ANCHO_MEDIO = 640;

// El panel se ve como en el computador: solo en la web y desde ANCHO_PANEL_ANCHO
export const esEscritorio = (ancho: number) => Platform.OS === "web" && ancho >= ANCHO_PANEL_ANCHO;

// Lo mismo, para la ventana actual (se actualiza al cambiar su tamaño)
export function useEscritorio() {
  const { width } = useWindowDimensions();
  return esEscritorio(width);
}
