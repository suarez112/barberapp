// Vincula el mensaje de error de un campo con el control que lo muestra, para que el lector de
// pantalla de la web lo anuncie al llegar al control. Módulo puro: se prueba con npm test.

// Id del texto de error a partir del id estable del componente (React useId). Solo letras, números,
// guion y guion bajo, para que sirva como id del DOM y en aria-describedby.
export const idMensajeError = (base: string) => `${base.replace(/[^A-Za-z0-9_-]/g, "")}-error`;

// Atributos para el control: solo cuando hay un error que mostrar; sin error, ninguno.
export const atributosError = (
  idError: string,
  error: string | null | undefined,
): { "aria-describedby"?: string; "aria-errormessage"?: string } =>
  error ? { "aria-describedby": idError, "aria-errormessage": idError } : {};
