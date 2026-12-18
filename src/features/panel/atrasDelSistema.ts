import { BackHandler } from "react-native";

// Android (e iOS, donde no hay botón atrás): el botón atrás del sistema llega por
// BackHandler. La versión web está en atrasDelSistema.web.ts.

// Escucha el botón atrás mientras el panel está a la vista; devuelve cómo dejar de escuchar
export function escucharAtras(alAtras: () => void): () => void {
  const sub = BackHandler.addEventListener("hardwareBackPress", () => {
    alAtras();
    return true;
  });
  return () => sub.remove();
}

// En Android la ventana abierta recibe el botón atrás antes que el panel
export const hayVentanaAbierta = () => false;

// Solo la web deja una entrada extra en el historial
export const retirarColchon = (): Promise<void> => Promise.resolve();
