// Aviso entre pestañas del mismo navegador: la pestaña a la que vuelve Wompi (/pagar/<referencia>) avisa a la
// pestaña que abrió el pago para que consulte el estado de inmediato. Solo viaja la referencia y el id de la
// transacción de la pasarela (los mismos de la URL de regreso): nada de sesión, tokens ni datos personales, y
// nada se guarda. La pestaña que recibe el aviso no confía en él: vuelve a preguntar al backend.
// Sin BroadcastChannel (navegadores viejos o el celular) no hay aviso y todo sigue como antes.

const NOMBRE_CANAL = "agendamiento-pagos";

type Mensaje =
  | { tipo: "volvio"; referencia: string; id: string | null }
  | { tipo: "recibido"; referencia: string };

const abrirCanal = (): BroadcastChannel | null => {
  try {
    return typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(NOMBRE_CANAL);
  } catch {
    return null;
  }
};

const leer = (dato: unknown): Mensaje | null => {
  if (!dato || typeof dato !== "object") return null;
  const m = dato as Record<string, unknown>;
  if (typeof m.referencia !== "string" || !m.referencia) return null;
  if (m.tipo === "recibido") return { tipo: "recibido", referencia: m.referencia };
  if (m.tipo === "volvio") {
    return { tipo: "volvio", referencia: m.referencia, id: typeof m.id === "string" && m.id ? m.id : null };
  }
  return null;
};

// La pestaña que espera el pago: al volver Wompi con esta referencia llama alVolver (con el id de la
// transacción, si vino) y responde que la recibió. Devuelve la función que deja de escuchar.
export const escucharRegreso = (referencia: string, alVolver: (id: string | null) => void) => {
  const canal = abrirCanal();
  if (!canal) return () => {};
  canal.onmessage = (evento: MessageEvent) => {
    const m = leer(evento.data);
    if (m?.tipo !== "volvio" || m.referencia !== referencia) return;
    try {
      canal.postMessage({ tipo: "recibido", referencia });
    } catch {
      // Sin respuesta, la otra pestaña ofrece el camino de siempre
    }
    alVolver(m.id);
  };
  return () => canal.close();
};

// La pestaña a la que vuelve Wompi: avisa y espera la respuesta. true si la pestaña que abrió el pago sigue
// abierta y esperando; false si no respondió a tiempo (se cerró, se recargó o el navegador no tiene el canal).
export const avisarRegreso = (referencia: string, id: string | null, esperaMs = 1500) =>
  new Promise<boolean>((resolver) => {
    const canal = abrirCanal();
    if (!canal) {
      resolver(false);
      return;
    }
    const terminar = (respuesta: boolean) => {
      clearTimeout(limite);
      canal.close();
      resolver(respuesta);
    };
    const limite = setTimeout(() => terminar(false), esperaMs);
    canal.onmessage = (evento: MessageEvent) => {
      const m = leer(evento.data);
      if (m?.tipo === "recibido" && m.referencia === referencia) terminar(true);
    };
    try {
      canal.postMessage({ tipo: "volvio", referencia, id });
    } catch {
      terminar(false);
    }
  });
