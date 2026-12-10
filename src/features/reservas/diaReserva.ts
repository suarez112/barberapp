// Día de la reserva pública (sin imports de la app: se prueba con `npm test`).

// Mientras la persona no elige un día, es "hoy" en la zona del negocio. Se calcula en cada
// render, así que si la zona llega después (el negocio aún cargaba y se usó el respaldo de
// Bogotá) el día se corrige solo. Un día elegido se respeta.
export const fechaDeReserva = (elegida: string | null, hoy: string): string => elegida ?? hoy;
