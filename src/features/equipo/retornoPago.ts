import { Platform } from "react-native";
import { clavePagoProfesional, esUrlPagoSegura, escribirMarca, leerMarca, MarcaPago } from "./pendientes";

// Antes de ir a la pasarela se guarda que la referencia es el cargo de un profesional (si es uno nuevo o la
// atención de alguien del equipo, y su nombre): Wompi vuelve a /pagar/<referencia>, la misma pantalla del pago
// del plan. Si el estado público de la orden trae su tipo, manda ese; esta marca queda de respaldo y da el nombre.
// Solo web (los pagos solo se hacen ahí). Si el navegador no guarda nada, se ve el resultado general.

export type TipoPasarela = "profesional" | "atencion";

const almacen = () => {
  if (Platform.OS !== "web") return null;
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
};

export const recordarPagoProfesional = (referencia: string, tipo: TipoPasarela, nombre: string) => {
  try {
    almacen()?.setItem(clavePagoProfesional(referencia), escribirMarca(tipo, nombre));
  } catch {
    // Sin almacenamiento: se muestra el resultado general
  }
};

export const leerPagoProfesional = (referencia: string): MarcaPago | null => {
  try {
    return leerMarca(almacen()?.getItem(clavePagoProfesional(referencia)));
  } catch {
    return null;
  }
};

// Va a la pasarela a pagar el cargo de un profesional (nuevo o la atención de alguien del equipo). Devuelve false (sin moverse) si la dirección no es
// https o no se está en la web.
export const seguirAPasarela = (referencia: string, urlPago: unknown, tipo: TipoPasarela, nombre: string) => {
  if (Platform.OS !== "web" || !esUrlPagoSegura(urlPago)) return false;
  recordarPagoProfesional(referencia, tipo, nombre);
  window.location.assign(urlPago);
  return true;
};
