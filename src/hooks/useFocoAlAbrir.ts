import { ComponentRef, RefObject, useEffect, useRef } from "react";
import { AccessibilityInfo, findNodeHandle, Platform, Text, View } from "react-native";

// Campos de texto que puede recibir el foco al abrir (los de solo lectura o deshabilitados no)
const SELECTOR_CAMPO =
  "input:not([type=hidden]):not([type=checkbox]):not([type=file]):not([disabled]):not([readonly]), textarea:not([disabled])";

// Al abrir una ventana (Modal), lleva el foco a su título: el lector de pantalla lo lee y la
// tecla Tab sigue desde ahí, dentro de la ventana. Devuelve la ref para el <Text> del título.
// El Modal de la web ya atrapa el foco y cierra con Escape; esto solo cambia dónde empieza.
// Con refCampos (un formulario), en la web el foco va a su primer campo de texto; si no tiene,
// al título. En Android/iOS sigue yendo al título: enfocar un campo abriría el teclado.
export function useFocoAlAbrir(visible: boolean, refCampos?: RefObject<ComponentRef<typeof View> | null>) {
  const refTitulo = useRef<ComponentRef<typeof Text>>(null);

  useEffect(() => {
    if (!visible) return;
    let cuadro = 0;
    let intentos = 0;
    // El Modal monta su contenido uno o dos cuadros después de visible=true
    const enfocar = () => {
      const nodo = refTitulo.current;
      if (!nodo) {
        if (intentos++ < 20) cuadro = requestAnimationFrame(enfocar);
        return;
      }
      if (Platform.OS === "web") {
        const contenedor = refCampos?.current as unknown as HTMLElement | null | undefined;
        const campo = contenedor?.querySelector<HTMLElement>(SELECTOR_CAMPO);
        if (campo) {
          campo.focus({ preventScroll: true });
          return;
        }
        const elemento = nodo as unknown as HTMLElement;
        // Enfocable solo por código: no entra al orden del Tab
        elemento.setAttribute("tabindex", "-1");
        elemento.focus({ preventScroll: true });
      } else {
        const handle = findNodeHandle(nodo);
        if (handle) AccessibilityInfo.setAccessibilityFocus(handle);
      }
    };
    cuadro = requestAnimationFrame(enfocar);
    return () => cancelAnimationFrame(cuadro);
  }, [visible, refCampos]);

  return refTitulo;
}
