import { useCallback, useEffect, useState } from "react";
import { describirError, registrarCausa } from "@/services/api/errores";
import { esCancelada } from "@/services/api/http";
import { Barbero } from "@/types";
import { listarEquipo, ProfesionalPendiente } from "./api";
import { PagoPendiente } from "./pendientes";

// Pendientes de pago de GET /equipo. Van aparte de los barberos del negocio: así nunca se eligen en la
// agenda ni se editan. onActivos recibe los activos de la misma consulta (p. ej. uno que se activó al
// aprobarse su pago) para sumarlos a la lista del negocio. atenciones: por id, la orden de los activos que
// esperan el pago para atender clientes.
export function usePendientes(token: string, onActivos: (activos: Barbero[]) => void) {
  const [pendientes, setPendientes] = useState<ProfesionalPendiente[]>([]);
  const [atenciones, setAtenciones] = useState<Record<string, PagoPendiente>>({});
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    const controlador = new AbortController();
    listarEquipo(token, controlador.signal)
      .then(({ activos, pendientes: p, atenciones: a }) => {
        setPendientes(p);
        setAtenciones(a);
        setError(null);
        onActivos(activos);
      })
      .catch((e) => {
        if (esCancelada(e)) return;
        registrarCausa("Equipo (pendientes de pago)", e);
        setError(describirError(e, { titulo: "", porDefecto: "No se pudo cargar el equipo." }).mensaje);
      });
    return () => controlador.abort();
    // onActivos se lee en cada consulta; cambiarlo no debe volver a consultar
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, intento]);

  const recargar = useCallback(() => setIntento((n) => n + 1), []);

  // Pone o quita (pago null) la orden de la atención pendiente de un integrante
  const cambiarAtencion = useCallback(
    (id: string, pago: PagoPendiente | null) =>
      setAtenciones((prev) => {
        const { [id]: _quitado, ...resto } = prev;
        return pago ? { ...resto, [id]: pago } : resto;
      }),
    [],
  );

  return { pendientes, setPendientes, atenciones, cambiarAtencion, error, recargar };
}
