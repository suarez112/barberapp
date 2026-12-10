// Rango libre de la cartera (sin imports de la app: se prueba con `npm test`).

export type RangoElegido = { desde: string; hasta: string };

// Mientras la persona no elige fechas, el rango va del primer día del mes de "hoy" hasta hoy.
// Se calcula en cada render con el "hoy" de la zona del negocio, así que si la zona llega
// después (el negocio aún cargaba y se usó el respaldo de Bogotá) el rango se corrige solo.
export const rangoLibre = (elegido: RangoElegido | null, hoy: string): RangoElegido =>
  elegido ?? { desde: `${hoy.slice(0, 8)}01`, hasta: hoy };
