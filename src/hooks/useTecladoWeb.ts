import { useEffect, useState } from "react";
import { Platform } from "react-native";

// Alto (px) que el teclado del celular tapa en la web. Chrome de Android y Safari solo achican la
// parte visible (visualViewport) al abrir el teclado: lo que está pegado abajo queda tapado. Con
// este alto una hoja o un formulario puede subir sobre el teclado. Fuera de la web, o sin teclado, 0.
export function useTecladoWeb(activo: boolean) {
  const [alto, setAlto] = useState(0);

  useEffect(() => {
    if (!activo || Platform.OS !== "web" || typeof window === "undefined" || !window.visualViewport) return;
    const vista = window.visualViewport;
    let cuadro = 0;
    const medir = () => {
      cancelAnimationFrame(cuadro);
      cuadro = requestAnimationFrame(() =>
        setAlto(Math.max(0, Math.round(window.innerHeight - vista.height - vista.offsetTop))),
      );
    };
    medir();
    vista.addEventListener("resize", medir);
    vista.addEventListener("scroll", medir);
    return () => {
      cancelAnimationFrame(cuadro);
      vista.removeEventListener("resize", medir);
      vista.removeEventListener("scroll", medir);
    };
  }, [activo]);

  return activo ? alto : 0;
}
