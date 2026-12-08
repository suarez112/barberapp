import { ComponentRef, RefObject, useEffect, useRef } from "react";
import { Platform, View } from "react-native";

const SELECTOR_VENTANA = '[aria-modal="true"]';

// ¿Esta ventana es la de más arriba? La de arriba tiene el foco (el Modal de react-native-web lo
// encierra en la ventana activa). El orden en la página no basta: un aviso (DialogoHost) se monta
// antes que el formulario y sin embargo se abre encima. Además no puede haber otra ventana después
// de esta en la página (la lista de un Desplegable que se está abriendo y aún no tiene el foco).
// Sin foco en ninguna parte (se tocó un espacio vacío), solo si es la única ventana abierta.
function esLaDeArriba(dialogo: Element) {
  const abiertos = Array.from(document.querySelectorAll(SELECTOR_VENTANA));
  const activo = document.activeElement;
  if (!activo || activo === document.body) return abiertos.length === 1 && abiertos[0] === dialogo;
  return dialogo.contains(activo) && abiertos[abiertos.length - 1] === dialogo;
}

// El Modal de react-native-web cierra con Escape al soltar la tecla (keyup). Si esta ventana ya se
// cerró al pulsarla, ese keyup llegaría a la ventana de abajo (que pasa a ser la activa) y la
// cerraría también: se descarta ese único keyup.
function ignorarSiguienteEscapeAlSoltar() {
  const ignorar = (e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    e.stopPropagation();
    quitar();
  };
  const quitar = () => {
    window.removeEventListener("keyup", ignorar, true);
    clearTimeout(reloj);
  };
  window.addEventListener("keyup", ignorar, true);
  // Si la tecla se suelta fuera de la página, no queda esperando al próximo Escape
  const reloj = setTimeout(quitar, 1000);
}

// Escape cierra la ventana (solo web) al primer intento. El Modal de react-native-web no siempre la
// recibe: un campo de texto detiene la tecla y la primera pulsación tras abrir a veces se pierde.
// Se escucha en captura, al pulsar. Cierra solo la ventana de más arriba (ver esLaDeArriba): con la
// lista de un Desplegable o un aviso encima, Escape cierra primero esa. `ref` es cualquier vista
// dentro de la ventana.
export function useEscapeCierra(activo: boolean, onCerrar: () => void, ref: RefObject<ComponentRef<typeof View> | null>) {
  const cerrarRef = useRef(onCerrar);
  useEffect(() => {
    cerrarRef.current = onCerrar;
  });

  useEffect(() => {
    if (!activo || Platform.OS !== "web" || typeof document === "undefined") return;
    const alPulsar = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.repeat) return;
      const caja = ref.current as unknown as HTMLElement | null;
      const dialogo = caja?.closest(SELECTOR_VENTANA);
      if (!dialogo || !esLaDeArriba(dialogo)) return;
      // Ninguna otra ventana atiende esta pulsación (dos hooks de la misma ventana, o la de abajo)
      e.stopImmediatePropagation();
      ignorarSiguienteEscapeAlSoltar();
      cerrarRef.current();
    };
    document.addEventListener("keydown", alPulsar, true);
    return () => document.removeEventListener("keydown", alPulsar, true);
  }, [activo, ref]);
}

// Hay otra ventana abierta además de esta (la del Modal que pide cerrarse)
export const hayOtraVentana = () =>
  Platform.OS === "web" && typeof document !== "undefined" && document.querySelectorAll(SELECTOR_VENTANA).length > 1;
