import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef } from "react";
import { Platform } from "react-native";
import { escucharAtras, hayVentanaAbierta } from "./atrasDelSistema";
import { decidirAtras } from "./decidirAtras";

type Opciones = {
  // Algo abierto dentro de la sección (ej. el detalle de un negocio) y cómo cerrarlo
  internoAbierto?: boolean;
  cerrarInterno?: () => void;
  // ¿Está en la sección o pestaña inicial? y cómo volver a ella
  enInicial: boolean;
  irAInicial: () => void;
  // En la pantalla inicial: pide confirmar el cierre de sesión
  preguntarSalir: () => void;
  // Solo el botón atrás de Android: en la web no se toca el historial
  soloAndroid?: boolean;
};

// Botón atrás de un panel (Android y navegador): primero cierra lo interno, luego vuelve a la
// sección inicial y, ya en ella, pregunta si cerrar sesión. Ver decidirAtras.
export function useAtrasDelPanel(opciones: Opciones) {
  // Se lee al pulsar atrás, no al renderizar
  const actuales = useRef(opciones);
  useEffect(() => {
    actuales.current = opciones;
  });
  const escuchar = !(opciones.soloAndroid && Platform.OS === "web");

  useFocusEffect(
    useCallback(() => {
      if (!escuchar) return undefined;
      return escucharAtras(() => {
        const o = actuales.current;
        const accion = decidirAtras({
          ventanaAbierta: hayVentanaAbierta(),
          internoAbierto: !!o.internoAbierto,
          enInicial: o.enInicial,
        });
        if (accion === "cerrarInterno") o.cerrarInterno?.();
        else if (accion === "irAInicial") o.irAInicial();
        else if (accion === "preguntarSalir") o.preguntarSalir();
      });
    }, [escuchar]),
  );
}
