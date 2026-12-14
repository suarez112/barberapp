// Qué hace el botón atrás (celular o navegador) dentro de un panel. Sin imports para
// probarlo con node --test (decidirAtras.test.mjs).

export type EstadoAtras = {
  // Un aviso, una confirmación u otra ventana encima (solo la web lo detecta: en Android
  // la ventana recibe el botón atrás antes que el panel)
  ventanaAbierta: boolean;
  // Algo abierto dentro de la sección (ej. el detalle de un negocio en el superadmin)
  internoAbierto: boolean;
  // ¿Está en la sección o pestaña inicial del panel?
  enInicial: boolean;
};

export type AccionAtras = "nada" | "cerrarInterno" | "irAInicial" | "preguntarSalir";

export function decidirAtras({ ventanaAbierta, internoAbierto, enInicial }: EstadoAtras): AccionAtras {
  // Con una ventana encima no se abre otra (nunca dos diálogos a la vez)
  if (ventanaAbierta) return "nada";
  if (internoAbierto) return "cerrarInterno";
  if (!enInicial) return "irAInicial";
  return "preguntarSalir";
}
