import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { hoyEn } from "@/utils/zonaHoraria";

// Ejecuta `accion` cada vez que la app vuelve a primer plano y cuando cambia
// el día en la zona del negocio (medianoche; sin zona, Bogotá), aunque la pantalla siga abierta.
export function useRefrescoDiario(accion: () => void, zona?: string | null) {
  const ultima = useRef(accion);
  const zonaActual = useRef(zona);
  useEffect(() => {
    ultima.current = accion;
    zonaActual.current = zona;
  });

  useEffect(() => {
    const sub = AppState.addEventListener("change", (estado) => {
      if (estado === "active") ultima.current();
    });
    let dia = hoyEn(zonaActual.current);
    // Con la app en segundo plano el reloj se detiene; al volver avisa AppState
    const reloj = setInterval(() => {
      const hoy = hoyEn(zonaActual.current);
      if (hoy === dia) return;
      dia = hoy;
      ultima.current();
    }, 60_000);
    return () => {
      sub.remove();
      clearInterval(reloj);
    };
  }, []);
}
