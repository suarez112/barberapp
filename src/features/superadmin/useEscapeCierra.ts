import { ComponentRef, RefObject, useEffect, useRef } from "react";
import { Platform, View } from "react-native";

// Escape cierra la ventana (solo web). El Modal de react-native-web no siempre la recibe: un campo
// de texto detiene la tecla y la primera pulsación tras abrir a veces se pierde. Se escucha en
// captura, al pulsar. Solo cierra si ESTA es la única ventana abierta: con otra encima (la lista de
// un Desplegable, un aviso) Escape cierra primero esa. `ref` es cualquier vista dentro de la ventana.
export function useEscapeCierra(activo: boolean, onCerrar: () => void, ref: RefObject<ComponentRef<typeof View> | null>) {
  const cerrarRef = useRef(onCerrar);
  useEffect(() => {
    cerrarRef.current = onCerrar;
  });

  useEffect(() => {
    if (!activo || Platform.OS !== "web" || typeof document === "undefined") return;
    const alPulsar = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const caja = ref.current as unknown as HTMLElement | null;
      const dialogo = caja?.closest('[aria-modal="true"]');
      const abiertos = document.querySelectorAll('[aria-modal="true"]');
      if (dialogo && abiertos.length === 1 && abiertos[0] === dialogo) cerrarRef.current();
    };
    document.addEventListener("keydown", alPulsar, true);
    return () => document.removeEventListener("keydown", alPulsar, true);
  }, [activo, ref]);
}

// Hay otra ventana abierta además de esta (la del Modal que pide cerrarse)
export const hayOtraVentana = () =>
  Platform.OS === "web" && typeof document !== "undefined" && document.querySelectorAll('[aria-modal="true"]').length > 1;
