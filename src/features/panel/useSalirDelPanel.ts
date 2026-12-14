import { confirmar } from "@/utils/dialogos";
import { useCallback } from "react";
import { useCerrarSesion } from "../sesion/useCerrarSesion";
import { useAtrasDelPanel } from "./useAtrasDelPanel";

// "Cerrar sesión" con confirmación
export function useConfirmarCerrarSesion() {
  const cerrarSesion = useCerrarSesion();

  return useCallback(async () => {
    const ok = await confirmar({
      titulo: "Cerrar sesión",
      mensaje: "¿Deseas salir? Tendrás que volver a iniciar sesión.",
      textoAceptar: "CERRAR SESIÓN",
      destructivo: true,
    });
    if (ok) cerrarSesion();
  }, [cerrarSesion]);
}

type Pestanas = {
  // ¿Está en la pestaña inicial? y cómo volver a ella
  enInicial: boolean;
  irAInicial: () => void;
};

const NADA = () => {};

// Además, el botón atrás no saca del panel con la sesión abierta: desde otra pestaña
// vuelve a la inicial y en la inicial pide cerrar la sesión. Con `pestanas` (paneles
// /panel y /admin) funciona en Android y en el navegador; sin ellas (Mis negocios del
// cliente), solo en Android, como siempre.
export function useSalirDelPanel(pestanas?: Pestanas) {
  const salir = useConfirmarCerrarSesion();
  useAtrasDelPanel({
    enInicial: pestanas?.enInicial ?? true,
    irAInicial: pestanas?.irAInicial ?? NADA,
    preguntarSalir: salir,
    soloAndroid: !pestanas,
  });
  return salir;
}
