// Qué puede elegir quien crea un integrante (rol y comisión), con las reglas del backend en POST /equipo.
// Módulo puro (npm test). Edición y "Mi perfil" no lo usan: se validan contra el nivel actual.

export type DatosNivel = {
  // nivel.id de GET /funciones
  nivelId: string | undefined;
  // profesionales.cobrados de GET /funciones
  cobrados: number | undefined;
};

export type ReglasNuevo = {
  // El nivel que tendría el negocio con este integrante es Equipo o mayor
  nivelResultante: boolean;
  puedeAdmin: boolean;
  puedeComision: boolean;
};

const esEquipoOMayor = (nivelId: string | undefined) => nivelId === "equipo" || nivelId === "pro";

// Sin datos de /funciones no se puede decidir: se usa `respaldo` (lo que ya decía el plan) y el
// backend valida igual.
export const reglasNuevoIntegrante = (
  datos: DatosNivel | null,
  atiendeClientes: boolean,
  respaldo: { roles: boolean; comisiones: boolean },
): ReglasNuevo => {
  if (!datos || datos.nivelId === undefined || datos.cobrados === undefined) {
    return { nivelResultante: respaldo.comisiones, puedeAdmin: respaldo.roles, puedeComision: respaldo.comisiones };
  }
  const actual = esEquipoOMayor(datos.nivelId);
  const nivelResultante = actual || (atiendeClientes && datos.cobrados + 1 >= 2);
  return {
    nivelResultante,
    // Un administrador que no atiende no cuenta en el cobro: solo se admite si el nivel actual ya lo incluye
    puedeAdmin: atiendeClientes ? nivelResultante : actual,
    puedeComision: nivelResultante,
  };
};

// Rol, atención y comisión que se envían al crear. El porcentaje solo viaja si corresponde: aunque sea 50,
// el backend responde 403 con solo verlo. El rol "admin" va con atiendeClientes explícito.
export const rolYComisionNuevo = (
  reglas: ReglasNuevo,
  elegido: { rol: "admin" | "empleado"; atiendeClientes: boolean; porcentaje: number },
) => ({
  rol: reglas.puedeAdmin && elegido.rol === "admin" ? ("admin" as const) : ("empleado" as const),
  atiendeClientes: elegido.atiendeClientes,
  ...(reglas.puedeComision ? { porcentajeGanancia: elegido.porcentaje } : {}),
});
