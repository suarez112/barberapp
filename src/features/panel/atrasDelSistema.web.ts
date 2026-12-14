import { dialogoActual } from "@/utils/dialogos";

// Web: el navegador no avisa antes de ir atrás, solo después (evento popstate). Por eso, mientras
// un panel está a la vista, encima de su entrada del historial hay otra igual (el "colchón"):
// [panel][colchón]. Atrás saca del colchón a la entrada del panel (misma dirección: la página no
// cambia), el panel decide qué hacer y se vuelve al colchón con history.forward(). Las pestañas y
// secciones no crean entradas. El colchón conserva el id que Expo Router guarda en history.state:
// así el router ve la misma entrada y no navega.
//
// Nunca se hace pushState al pulsar atrás: Chrome (history manipulation intervention) marca como
// "saltable" con su botón atrás todo el documento si agrega una entrada sin un gesto de la persona
// posterior al último atrás/adelante, y entonces atrás sale de la página. Ir a una entrada que ya
// existe (forward) no agrega ninguna. El colchón se crea al montar el panel, justo después del
// toque o Enter de "Entrar"; si llegara a faltar, se vuelve a poner en el siguiente toque o tecla.

const MARCA = "colchonAtras";

const esColchon = (estado: unknown) =>
  typeof estado === "object" && estado !== null && (estado as Record<string, unknown>)[MARCA] === true;

const idDe = (estado: unknown) =>
  typeof estado === "object" && estado !== null ? (estado as Record<string, unknown>).id : undefined;

// Desde que se retira el colchón (al cerrar sesión) hasta que se monta otro panel, ni ese "atrás"
// ni los toques lo manejan ni lo vuelven a poner
let retirando = false;
// El popstate del forward que hace el propio panel tampoco es un "atrás"
let avanzando = false;

function ponerColchon() {
  if (esColchon(window.history.state)) return;
  window.history.pushState({ ...(window.history.state ?? {}), [MARCA]: true }, "", window.location.href);
}

const GESTOS = ["pointerdown", "keydown"] as const;

export function escucharAtras(alAtras: () => void): () => void {
  // La entrada del panel (la de debajo del colchón) tiene el mismo id que el colchón
  let idPanel: unknown;
  let relojAvance: ReturnType<typeof setTimeout> | undefined;

  // Solo dentro de un gesto real: el colchón que falte se pone en el siguiente toque o tecla
  const alGesto = () => {
    if (retirando || avanzando || idDe(window.history.state) !== idPanel) return;
    ponerColchon();
  };

  const volverAlColchon = () => {
    avanzando = true;
    // Si no hubiera entrada adelante, forward no hace nada ni dispara popstate
    relojAvance = setTimeout(() => {
      avanzando = false;
    }, 300);
    window.history.forward();
  };

  const alCambiar = () => {
    const estado = window.history.state;
    if (avanzando) {
      avanzando = false;
      clearTimeout(relojAvance);
      return;
    }
    // Adelante (de vuelta al colchón) o un salto a otra página: lo maneja el router
    if (retirando || esColchon(estado) || idDe(estado) !== idPanel) return;
    alAtras();
    volverAlColchon();
  };

  // Al llegar con un Redirect o un replace, el router cambia la dirección justo después de
  // mostrar el panel: el colchón se pone cuando ya terminó, para copiar la dirección final
  const reloj = setTimeout(() => {
    retirando = false;
    ponerColchon();
    idPanel = idDe(window.history.state);
    window.addEventListener("popstate", alCambiar);
    GESTOS.forEach((g) => window.addEventListener(g, alGesto, true));
  }, 0);
  return () => {
    clearTimeout(reloj);
    clearTimeout(relojAvance);
    window.removeEventListener("popstate", alCambiar);
    GESTOS.forEach((g) => window.removeEventListener(g, alGesto, true));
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
      resolve();
    };
    const reloj = setTimeout(listo, 300);
    window.addEventListener("popstate", listo);
    window.history.back();
  });
}
