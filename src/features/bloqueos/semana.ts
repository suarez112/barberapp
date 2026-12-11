// Lunes de la semana de una fecha de negocio "AAAA-MM-DD" (sin imports de la app: se prueba con `npm test`).
// Se arma con año/mes/día locales: new Date("AAAA-MM-DD") se interpretaría en UTC y correría el día.
export const lunesDeFecha = (fecha: string): Date => {
  const [y, m, d] = fecha.split("-").map(Number);
  const f = new Date(y, m - 1, d);
  return new Date(y, m - 1, d - ((f.getDay() + 6) % 7));
};
