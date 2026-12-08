import { Platform } from "react-native";

// La pasarela se abre en otra pestaña para no perder la sesión, que en la web vive solo en memoria.
// Los navegadores bloquean las ventanas que no se abren dentro de un toque: por eso la pestaña se abre en
// blanco al instante (dentro del toque) y recibe la dirección de pago cuando responde el backend.

// Abre la pestaña en blanco. null si no es la web o el navegador la bloqueó (entonces se usa la misma pestaña).
export const abrirPestanaPago = (): Window | null => {
  if (Platform.OS !== "web" || typeof window === "undefined") return null;
  try {
    const pestana = window.open("", "_blank");
    if (!pestana) return null;
    try {
      // La pasarela no puede tocar esta pestaña (el aviso de regreso va por BroadcastChannel)
      pestana.opener = null;
      pestana.document.title = "Pasarela de pago";
      pestana.document.body.textContent = "Abriendo la pasarela de pago…";
    } catch {
      // Sin acceso al documento: igual sirve para ir a la pasarela
    }
    return pestana;
  } catch {
    return null;
  }
};

// Lleva la pestaña abierta a la pasarela. false si ya se cerró (la persona la cerró antes de tiempo).
export const llevarAPasarela = (pestana: Window, url: string) => {
  try {
    if (pestana.closed) return false;
    pestana.location.replace(url);
    return true;
  } catch {
    return false;
  }
};

// Cierra la pestaña en blanco cuando al final no hay nada que pagar o el pago no se pudo iniciar
export const cerrarPestana = (pestana: Window | null) => {
  try {
    if (pestana && !pestana.closed) pestana.close();
  } catch {
    // Ya no existe
  }
};
