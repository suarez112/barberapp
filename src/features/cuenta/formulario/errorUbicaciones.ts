// Sin imports de la app: se prueba con `npm test`.

// El error de un país solo se ve si ese país no tiene lista disponible
export const errorVisible = (
  conLista: boolean,
  tieneLista: boolean,
  error: { pais: string; mensaje: string } | null,
  pais: string,
): string | null => (conLista && !tieneLista && error?.pais === pais ? error.mensaje : null);
