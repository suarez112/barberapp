// Espera del resultado de un pago que se hace en otra pestaña. Consulta el estado de la orden de forma
// escalonada: el backend permite solo 30 consultas públicas del estado por IP cada 15 minutos (y la pestaña
// a la que vuelve Wompi también consulta), así que al principio se pregunta seguido y luego más espaciado.
// Módulo puro (sin React ni red) para probarlo con node --test.

export type EstadoPago = "aprobado" | "pendiente" | "rechazado";

// esperando: consulta periódica en curso. pausada: el backend respondió que hubo demasiadas consultas.
// agotado: pasó el tiempo máximo sin respuesta final. En los dos últimos solo se verifica a mano.
export type EstadoEspera = "esperando" | "aprobado" | "rechazado" | "pausada" | "agotado";

export const MAXIMO_ESPERA_MS = 10 * 60_000;

// Pausa antes de la próxima consulta según el tiempo que lleva la espera (unas 24 consultas en 10 minutos)
export const intervaloPara = (transcurridoMs: number) => {
  if (transcurridoMs < 30_000) return 4_000;
  if (transcurridoMs < 2 * 60_000) return 15_000;
  return 45_000;
};

export type Reloj = {
  ahora: () => number;
  programar: (fn: () => void, ms: number) => unknown;
  cancelar: (id: unknown) => void;
};

const relojReal: Reloj = {
  ahora: () => Date.now(),
  programar: (fn, ms) => setTimeout(fn, ms),
  cancelar: (id) => clearTimeout(id as ReturnType<typeof setTimeout>),
};

type Opciones = {
  consultar: (signal: AbortSignal) => Promise<EstadoPago>;
  alCambiar: (estado: EstadoEspera) => void;
  // ¿El error es el límite de consultas del backend (429)? Entonces se pausa en vez de seguir preguntando
  esLimite?: (e: unknown) => boolean;
  maximoMs?: number;
  intervalo?: (transcurridoMs: number) => number;
  reloj?: Reloj;
};

// Empieza a esperar: la primera consulta sale tras el primer intervalo (la persona todavía está pagando).
// verificarAhora consulta de inmediato (también en pausa o agotada, una sola vez); detener corta todo y
// descarta respuestas tardías.
export function crearEsperaPago({
  consultar,
  alCambiar,
  esLimite = () => false,
  maximoMs = MAXIMO_ESPERA_MS,
  intervalo = intervaloPara,
  reloj = relojReal,
}: Opciones) {
  const inicio = reloj.ahora();
  let detenida = false;
  let temporizador: unknown = null;
  let controlador: AbortController | null = null;
  let estado: EstadoEspera = "esperando";

  const cambiar = (nuevo: EstadoEspera) => {
    if (nuevo === estado) return;
    estado = nuevo;
    alCambiar(nuevo);
  };

  const cancelarTemporizador = () => {
    if (temporizador !== null) reloj.cancelar(temporizador);
    temporizador = null;
  };

  const programar = () => {
    const transcurrido = reloj.ahora() - inicio;
    if (transcurrido >= maximoMs) {
      cambiar("agotado");
      return;
    }
    cambiar("esperando");
    temporizador = reloj.programar(() => {
      temporizador = null;
      void consulta();
    }, Math.min(intervalo(transcurrido), maximoMs - transcurrido));
  };

  const consulta = async () => {
    if (detenida || controlador) return;
    cancelarTemporizador();
    // En pausa o agotada solo se verifica a mano: un resultado no final no reanuda la consulta automática
    const soloManual = estado === "pausada" || estado === "agotado";
    const propio = new AbortController();
    controlador = propio;
    let resultado: EstadoPago | null = null;
    let limite = false;
    try {
      resultado = await consultar(propio.signal);
    } catch (e) {
      // Un error de red pasa: se sigue esperando. El límite del backend pausa la consulta automática.
      limite = esLimite(e);
    } finally {
      if (controlador === propio) controlador = null;
    }
    if (detenida) return;
    if (resultado === "aprobado" || resultado === "rechazado") {
      detenida = true;
      cambiar(resultado);
      return;
    }
    if (soloManual) return;
    if (limite) {
      cambiar("pausada");
      return;
    }
    programar();
  };

  const detener = () => {
    detenida = true;
    cancelarTemporizador();
    controlador?.abort();
    controlador = null;
  };

  programar();

  return {
    verificarAhora: () => void consulta(),
    detener,
    estado: () => estado,
  };
}
