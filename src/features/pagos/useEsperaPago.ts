import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "@/services/api/http";
import { consultarEstadoPago } from "./api";
import { escucharRegreso } from "./canalPago";
import { crearEsperaPago, EstadoEspera } from "./esperaPago";

export type EsperaPago = { referencia: string; estado: EstadoEspera };

type Final = "aprobado" | "rechazado";

// Espera en esta pestaña el resultado de un pago abierto en otra: consulta el estado de la orden de forma
// escalonada y, si la pestaña de Wompi avisa que volvió, consulta de inmediato. Se detiene al cerrar el panel,
// al cancelar o al salir de la pantalla. alTerminar recibe el resultado final (aprobado o rechazado).
export function useEsperaPago(alTerminar?: (estado: Final, referencia: string) => void) {
  const [espera, setEspera] = useState<EsperaPago | null>(null);
  const control = useRef<{ verificar: () => void; detener: () => void } | null>(null);
  const alTerminarRef = useRef(alTerminar);
  useEffect(() => {
    alTerminarRef.current = alTerminar;
  });

  const detener = useCallback(() => {
    control.current?.detener();
    control.current = null;
  }, []);

  const iniciar = useCallback(
    (referencia: string) => {
      detener();
      // Id de la transacción que trae la pestaña de regreso: con él el backend confirma con la pasarela
      let idTransaccion: string | undefined;
      const espera = crearEsperaPago({
        consultar: (signal) =>
          consultarEstadoPago(referencia, idTransaccion, signal).then((r) => r.estado),
        esLimite: (e) => e instanceof ApiError && e.status === 429,
        alCambiar: (estado) => {
          setEspera((actual) => (actual?.referencia === referencia ? { referencia, estado } : actual));
          if (estado === "aprobado" || estado === "rechazado") alTerminarRef.current?.(estado, referencia);
        },
      });
      const dejarDeEscuchar = escucharRegreso(referencia, (id) => {
        if (id) idTransaccion = id;
        espera.verificarAhora();
      });
      control.current = {
        verificar: espera.verificarAhora,
        detener: () => {
          espera.detener();
          dejarDeEscuchar();
        },
      };
      setEspera({ referencia, estado: "esperando" });
    },
    [detener],
  );

  // Cancela la espera o cierra el panel: no se consulta más
  const cerrar = useCallback(() => {
    detener();
    setEspera(null);
  }, [detener]);

  const verificar = useCallback(() => control.current?.verificar(), []);

  // Al salir de la pantalla
  useEffect(() => detener, [detener]);

  return { espera, iniciar, verificar, cerrar };
}
