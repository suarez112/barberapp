import { Platform } from "react-native";
import { clavePagoProfesional, esUrlPagoSegura } from "./pendientes";

// Antes de ir a la pasarela se guarda que la referencia es el cargo de un profesional (y su nombre): Wompi
// vuelve a /pagar/<referencia>, la misma pantalla del pago del plan, y así sabe qué resultado mostrar.
// Solo web (los pagos solo se hacen ahí). Si el navegador no guarda nada, se ve el resultado general.

const almacen = () => {
  if (Platform.OS !== "web") return null;
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
};

export const recordarPagoProfesional = (referencia: string, nombre: string) => {
  try {
    almacen()?.setItem(clavePagoProfesional(referencia), nombre);
  } catch {
    // Sin almacenamiento: se muestra el resultado general
  }
};

export const leerPagoProfesional = (referencia: string): string | null => {
  try {
    return almacen()?.getItem(clavePagoProfesional(referencia)) ?? null;
  } catch {
    return null;
  }
};

// Va a la pasarela a pagar el cargo de un profesional. Devuelve false (sin moverse) si la dirección no es
// https o no se está en la web.
export const seguirAPasarela = (referencia: string, urlPago: unknown, nombre: string) => {
  if (Platform.OS !== "web" || !esUrlPagoSegura(urlPago)) return false;
  recordarPagoProfesional(referencia, nombre);
  window.location.assign(urlPago);
  return true;
};
