// Reglas de los formularios de Equipo ("Nuevo integrante", editar integrante y "Mi perfil"): las mismas
// del backend (equipo.rutas.ts), para avisar en cada campo antes de enviar. Módulo puro (npm test).

// Usuario: 3 a 60 caracteres, solo letras sin tilde, números, punto, guion o guion bajo
export const USUARIO_MIN = 3;
export const USUARIO_MAX = 60;
const PATRON_USUARIO = /^[A-Za-z0-9._-]{3,60}$/;
export const MENSAJE_USUARIO =
  "El usuario debe tener entre 3 y 60 caracteres: letras, números, punto, guion o guion bajo.";

// Nombre (obligatorio) y especialidad (opcional): máximo 100 caracteres
export const NOMBRE_MAX = 100;
export const ESPECIALIDAD_MAX = 100;

export const MENSAJE_PORCENTAJE = "Escribe un número de 0 a 100, por ejemplo 50.";

// La contraseña nueva usa las reglas de utils/clave.ts (claveNueva del backend); se reciben aquí
// para que este módulo no importe nada de la app
export type ReglasClave = { valida: (clave: string) => boolean; mensaje: string };

export type CampoEquipo = "nombre" | "usuario" | "clave" | "especialidad" | "porcentaje";
export type ErroresEquipo = Partial<Record<CampoEquipo, string>>;

export const usuarioValido = (usuario: string) => PATRON_USUARIO.test(usuario.trim());

// Porcentaje escrito ("" = valor por defecto) a número; NaN si no es un número
export const porcentajeDe = (texto: string, porDefecto: number) =>
  texto.trim() ? Number(texto) : porDefecto;

const porcentajeValido = (pct: number) => !isNaN(pct) && pct >= 0 && pct <= 100;

const errorNombre = (nombre: string, vacio: string) => {
  const n = nombre.trim();
  if (!n) return vacio;
  if (n.length > NOMBRE_MAX) return `El nombre admite máximo ${NOMBRE_MAX} caracteres.`;
  return undefined;
};

const errorEspecialidad = (especialidad: string) =>
  especialidad.trim().length > ESPECIALIDAD_MAX
    ? `La especialidad admite máximo ${ESPECIALIDAD_MAX} caracteres.`
    : undefined;

// Quita las claves sin error
const limpiar = (errores: ErroresEquipo): ErroresEquipo =>
  Object.fromEntries(Object.entries(errores).filter(([, v]) => v)) as ErroresEquipo;

// "Nuevo integrante" y editar integrante. Al editar, la contraseña vacía deja la actual.
export const erroresIntegrante = (
  campos: { nombre: string; usuario: string; clave: string; especialidad: string; porcentaje: string },
  opciones: { enEdicion: boolean; conComision: boolean; porcentajePorDefecto: number; clave: ReglasClave },
): ErroresEquipo => {
  const usuario = campos.usuario.trim();
  const clave = campos.clave.trim();
  return limpiar({
    nombre: errorNombre(campos.nombre, "Escribe el nombre del integrante."),
    usuario: !usuario
      ? "Escribe el usuario con el que entrará a la app."
      : !usuarioValido(usuario)
        ? MENSAJE_USUARIO
        : undefined,
    clave:
      !opciones.enEdicion && !clave
        ? "Escribe una contraseña nueva."
        : clave && !opciones.clave.valida(clave)
          ? opciones.clave.mensaje
          : undefined,
    especialidad: errorEspecialidad(campos.especialidad),
    porcentaje:
      opciones.conComision && !porcentajeValido(porcentajeDe(campos.porcentaje, opciones.porcentajePorDefecto))
        ? MENSAJE_PORCENTAJE
        : undefined,
  });
};

// "Mi perfil" de la cuenta de administración (sin usuario ni contraseña: son los de su cuenta)
export const erroresMiPerfil = (
  campos: { nombre: string; especialidad: string; porcentaje: string },
  opciones: { conComision: boolean; porcentajePorDefecto: number },
): ErroresEquipo =>
  limpiar({
    nombre: errorNombre(campos.nombre, "Escribe tu nombre como lo verán tus clientes."),
    especialidad: errorEspecialidad(campos.especialidad),
    porcentaje:
      opciones.conComision && !porcentajeValido(porcentajeDe(campos.porcentaje, opciones.porcentajePorDefecto))
        ? MENSAJE_PORCENTAJE
        : undefined,
  });

// Campo al que corresponde un 400 de validación del backend (su mensaje dice el campo), entre los que se
// ven en el formulario. null si no se puede saber: entonces se muestra la ventana de error de siempre.
export const campoDelError = (mensaje: string, visibles: readonly CampoEquipo[]): CampoEquipo | null => {
  const m = mensaje.toLowerCase();
  const campo: CampoEquipo | null = m.includes('"usuario"') || m.startsWith("el usuario")
    ? "usuario"
    : m.includes('"clave"') || m.includes("contraseña")
      ? "clave"
      : m.includes('"nombre"')
        ? "nombre"
        : m.includes('"especialidad"')
          ? "especialidad"
          : m.includes("porcentaje")
            ? "porcentaje"
            : null;
  return campo && visibles.includes(campo) ? campo : null;
};
