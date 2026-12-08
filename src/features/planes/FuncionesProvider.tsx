import { ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { PAGOS_EN_APP } from "@/config/pagos";
import { registrarCausa } from "@/services/api/errores";
import { esCancelada } from "@/services/api/http";
import { Suscripcion } from "../cuenta/api";
import { obtenerFunciones, RespuestaFunciones } from "./api";
import { insumosCobro, sinCotizacion } from "./cobro";
import { FuncionesContext, Valor } from "./funcionesContexto";
import PlanesModal from "./PlanesModal";
import { usePlanes } from "./usePlanes";

type Props = {
  token: string;
  suscripcion: Suscripcion | null;
  children: ReactNode;
};

// Funciones que incluye el plan del negocio (una sola consulta para todo el panel del administrador)
// y la pantalla de planes a la que llevan los candados.
export function FuncionesProvider({ token, suscripcion, children }: Props) {
  const [respuesta, setRespuesta] = useState<RespuestaFunciones | null>(null);
  // Insumos con los que el backend calculó la cotización de la respuesta (null si la última consulta falló)
  const [cotizadoCon, setCotizadoCon] = useState<string | null>(null);
  const [cargada, setCargada] = useState(false);
  const [verPlanes, setVerPlanes] = useState(false);
  // Nivel, profesionales cobrados y pagados, periodo y días que faltan: de ellos sale el cargo del próximo
  const insumos = insumosCobro(suscripcion);
  const { planes } = usePlanes();

  // Se vuelve a pedir cuando cambia alguno de los insumos del cobro
  useEffect(() => {
    const controlador = new AbortController();
    obtenerFunciones(token, controlador.signal)
      .then((r) => {
        setRespuesta(r);
        setCotizadoCon(insumos);
      })
      .catch((e) => {
        if (esCancelada(e)) return;
        registrarCausa("Funciones del plan", e);
        setCotizadoCon(null);
      })
      .finally(() => {
        if (!controlador.signal.aborted) setCargada(true);
      });
    return () => controlador.abort();
  }, [token, insumos]);

  // Mientras llega la nueva, y si falla, el aviso de cargo no usa la cotización anterior (muestra que el
  // monto no está disponible); las funciones del plan sí se conservan
  const datos = useMemo(
    () => (cotizadoCon === insumos ? respuesta : sinCotizacion(respuesta)),
    [respuesta, cotizadoCon, insumos],
  );

  const funcion = useCallback((id: string) => datos?.funciones.find((f) => f.id === id), [datos]);
  const abrirPlanes = useCallback(() => setVerPlanes(true), []);

  const valor = useMemo<Valor>(
    () => ({
      cargada,
      datos,
      planes,
      funcion,
      incluida: (id) => funcion(id)?.incluida ?? true,
      abrirPlanes,
    }),
    [cargada, datos, planes, funcion, abrirPlanes],
  );

  return (
    <FuncionesContext.Provider value={valor}>
      {children}
      {PAGOS_EN_APP ? (
        <PlanesModal visible={verPlanes} onCerrar={() => setVerPlanes(false)} suscripcion={suscripcion} />
      ) : null}
    </FuncionesContext.Provider>
  );
}
