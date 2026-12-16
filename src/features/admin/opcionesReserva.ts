// Lógica de "Horarios de reserva": qué se muestra y qué se envía a PUT /admin/empresa/intervalo.
// Módulo puro (sin imports) para probarlo con node --test.

// Las dos opciones de los bloqueos del negocio (GET /admin/empresa/intervalo); false por defecto
export type OpcionesBloqueo = {
  bloqueoOfertaDesdeFin: boolean;
  bloqueoPermiteCruce: boolean;
};

export type CambiosReserva = Partial<OpcionesBloqueo> & { intervaloMinutos?: number };

// Lo que ve la pantalla: lo guardado con los interruptores que tocó encima.
// Sin opciones (cargando, sin permiso o con error) no hay interruptores: null.
export const opcionesElegidas = (
  guardadas: OpcionesBloqueo | null | undefined,
  tocadas: Partial<OpcionesBloqueo>,
): OpcionesBloqueo | null => (guardadas ? { ...guardadas, ...tocadas } : null);

// Solo los campos distintos de lo guardado; {} si no hay nada que guardar
export const cambiosReserva = (
  guardado: { intervaloMinutos: number; opciones: OpcionesBloqueo | null | undefined },
  elegido: { intervaloMinutos: number; opciones: OpcionesBloqueo | null },
): CambiosReserva => {
  const cambios: CambiosReserva = {};
  if (elegido.intervaloMinutos !== guardado.intervaloMinutos)
    cambios.intervaloMinutos = elegido.intervaloMinutos;
  if (guardado.opciones && elegido.opciones) {
    if (elegido.opciones.bloqueoOfertaDesdeFin !== guardado.opciones.bloqueoOfertaDesdeFin)
      cambios.bloqueoOfertaDesdeFin = elegido.opciones.bloqueoOfertaDesdeFin;
    if (elegido.opciones.bloqueoPermiteCruce !== guardado.opciones.bloqueoPermiteCruce)
      cambios.bloqueoPermiteCruce = elegido.opciones.bloqueoPermiteCruce;
  }
  return cambios;
};

export const hayCambios = (cambios: CambiosReserva) => Object.keys(cambios).length > 0;
