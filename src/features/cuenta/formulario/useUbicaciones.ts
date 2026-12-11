import { useEffect, useState } from "react";
import { describirError } from "@/services/api/errores";
import { usaListaOficial } from "@/utils/paisNegocio";
import { Departamento, listarUbicaciones } from "../api";
import { errorVisible } from "./errorUbicaciones";

// La lista casi nunca cambia: se pide una sola vez por país mientras la app está abierta
const enCache = new Map<string, Departamento[]>();

// Departamentos (Colombia) o estados (Venezuela) con sus municipios, desde el backend.
// Un país sin lista oficial no pide nada y devuelve null
export function useUbicaciones(pais: string) {
  const conLista = usaListaOficial(pais);
  // La lista guarda de qué país es: al cambiar de país no se muestra la del anterior
  const [cargada, setCargada] = useState<{ pais: string; lista: Departamento[] } | null>(null);
  const [error, setError] = useState<{ pais: string; mensaje: string } | null>(null);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    if (!conLista || enCache.has(pais)) return;
    let vigente = true;
    listarUbicaciones(pais)
      .then((lista) => {
        enCache.set(pais, lista);
        if (vigente) setCargada({ pais, lista });
      })
      .catch((e) => {
        if (vigente)
          setError({
            pais,
            mensaje: describirError(e, { titulo: "", porDefecto: "No se pudo cargar la lista." }).mensaje,
          });
      });
    return () => {
      vigente = false;
    };
  }, [pais, conLista, intento]);

  const reintentar = () => {
    setError(null);
    setIntento((n) => n + 1);
  };

  const departamentos = !conLista
    ? null
    : (enCache.get(pais) ?? (cargada?.pais === pais ? cargada.lista : null));
  return {
    departamentos,
    error: errorVisible(conLista, departamentos !== null, error, pais),
    reintentar,
  };
}
