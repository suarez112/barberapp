import { dialogoActual } from "@/utils/dialogos";

// Web: el navegador no avisa antes de ir atrás, solo después (evento popstate). Por eso, mientras
// un panel está a la vista, encima de su entrada del historial se pone otra igual (el "colchón").
// Atrás saca del colchón a la entrada del panel (misma dirección: la página no cambia), el panel
// decide qué hacer y el colchón se vuelve a poner. Las pestañas y secciones no crean entradas.
// El colchón conserva el id que Expo Router guarda en history.state: así el router ve la misma
// entrada y no navega.

const MARCA = "colchonAtras";

const esColchon = (estado: unknown) =>
  typeof estado === "object" && estado !== null && (estado as Record<string, unknown>)[MARCA] === true;

const idDe = (estado: unknown) =>
  typeof estado === "object" && estado !== null ? (estado as Record<string, unknown>).id : undefined;

// Mientras se retira el colchón, ese "atrás" no lo maneja el panel
let retirando = false;

function ponerColchon() {
  if (esColchon(window.history.state)) return;
  window.history.pushState({ ...(window.history.state ?? {}), [MARCA]: true }, "", window.location.href);
}

export function escucharAtras(alAtras: () => void): () => void {
  // La entrada del panel (la de debajo del colchón) tiene el mismo id que el colchón
  let idPanel: unknown;

  const alCambiar = () => {
    const estado = window.history.state;
    // Adelante (de vuelta al colchón) o un salto a otra página: lo maneja el router
    if (retirando || esColchon(estado) || idDe(estado) !== idPanel) return;
    alAtras();
    ponerColchon();
  };

  // Al llegar con un Redirect o un replace, el router cambia la dirección justo después de
  // mostrar el panel: el colchón se pone cuando ya terminó, para copiar la dirección final
  const reloj = setTimeout(() => {
    ponerColchon();
    idPanel = idDe(window.history.state);
    window.addEventListener("popstate", alCambiar);
  }, 0);
  return () => {
    clearTimeout(reloj);
    window.removeEventListener("popstate", alCambiar);
  };
}

// Un aviso o confirmación de la app, o cualquier otra ventana (Modal) abierta
export const hayVentanaAbierta = () =>
  dialogoActual() !== undefined || document.querySelector('[aria-modal="true"]') !== null;

// Antes de cerrar sesión se quita el colchón: así, tras cerrarla, atrás no vuelve a la
// dirección del panel. Espera a que el navegador termine de retroceder (máx. 300 ms).
export function retirarColchon(): Promise<void> {
  if (!esColchon(window.history.state)) return Promise.resolve();
  retirando = true;
  return new Promise((resolve) => {
    const listo = () => {
      clearTimeout(reloj);
      window.removeEventListener("popstate", listo);
      retirando = false;
      resolve();
    };
    const reloj = setTimeout(listo, 300);
    window.addEventListener("popstate", listo);
    window.history.back();
  });
}
