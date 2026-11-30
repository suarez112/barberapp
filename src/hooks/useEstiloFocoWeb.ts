import { useEffect } from "react";
import { Platform } from "react-native";
import { useAppTheme } from "@/theme/ThemeProvider";

const ID_ESTILO = "estilo-foco-web";

// Un solo anillo de foco con teclado para todo lo tocable en la web (Tocable, Pressable, Boton,
// casillas, interruptores). Sin esto el navegador pinta su propio contorno (blanco/negro, por
// fuera de la caja) y el Switch de react-native-web suma un halo de 10 px alrededor del pulgar.
// - El anillo va por dentro de la caja (outline-offset -2px): tapa el borde de 1 px igual que el
//   borde de 2 px de CampoTexto, sigue el borderRadius, no cambia el tamaño y no lo corta un
//   contenedor con overflow oculto (Selector, la lista de días con scroll).
// - Debajo del anillo va una franja de 2 px del color de fondo: así se ve también sobre un fondo
//   del mismo color que el anillo (botón primario, pestaña activa del Selector).
// - Con error (aria-invalid) el anillo es rojo y va por fuera, como en CampoTexto.
// - Los <input>/<textarea> de texto quedan fuera: CampoTexto dibuja su propio borde de foco.
// - El clic con el mouse no muestra anillo: solo :focus-visible (teclado).
const CSS = `
[tabindex]:not(input):not(textarea):focus,
input[role="switch"]:focus,
input[type="checkbox"]:focus {
  outline: none;
}
[tabindex]:not(input):not(textarea):focus-visible {
  outline: 2px solid var(--color-foco);
  outline-offset: -2px;
  box-shadow: inset 0 0 0 4px var(--color-foco-contraste);
}
[tabindex][aria-invalid="true"]:not(input):not(textarea):focus-visible {
  outline-color: var(--color-foco-error);
  outline-offset: 0;
  box-shadow: none;
}
input[role="switch"]:focus-visible {
  outline: 2px solid var(--color-foco);
  outline-offset: 0;
  border-radius: 9999px;
}
div:has(> input[role="switch"]) > div:nth-child(2) {
  box-shadow: 0px 1px 3px rgba(0, 0, 0, 0.5) !important;
}
`;

// Instala la hoja de estilos una vez y actualiza los colores al cambiar de tema
export function useEstiloFocoWeb() {
  const { colors } = useAppTheme();

  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    let estilo = document.getElementById(ID_ESTILO);
    if (!estilo) {
      estilo = document.createElement("style");
      estilo.id = ID_ESTILO;
      document.head.appendChild(estilo);
    }
    estilo.textContent = CSS;
  }, []);

  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    const raiz = document.documentElement.style;
    raiz.setProperty("--color-foco", colors.inputBorderFoco);
    raiz.setProperty("--color-foco-error", colors.error);
    raiz.setProperty("--color-foco-contraste", colors.bg);
  }, [colors.inputBorderFoco, colors.error, colors.bg]);
}
