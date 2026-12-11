// Día de la reserva pública (sin imports de la app: se prueba con `npm test`).

// Mientras la persona no elige un día, es "hoy" en la zona del negocio. Se calcula en cada
// render, así que si la zona llega después (el negocio aún cargaba y se usó el respaldo de
// Bogotá) el día se corrige solo. Un día elegido se respeta.
export const fechaDeReserva = (elegida: string | null, hoy: string): string => elegida ?? hoy;

// La hora elegida queda ligada al día en que se eligió: si el día cambia sin que la persona lo
// elija (llega la zona del negocio, pasa la medianoche), esa hora ya no vale.
export const horaDelDia = (elegida: { fecha: string; hora: string } | null, fecha: string): string =>
  elegida && elegida.fecha === fecha ? elegida.hora : "";
