// Máscara de teléfono de Venezuela (sin imports de la app: se prueba con `npm test`).

// Colombia y Venezuela se agrupan 3-3-4 ("300 123 4567"); libphonenumber deja "300 1234567"
export const grupos334 = (digitos: string) =>
  [digitos.slice(0, 3), digitos.slice(3, 6), digitos.slice(6)].filter(Boolean).join(" ");

// Venezuela mientras se escribe: con el 0 inicial "0414 123 4567"; sin él "414 123 4567".
// null si ya pasó del largo de un móvil venezolano (11 dígitos con 0, 10 sin él).
export const mascaraVenezuela = (d: string): string | null => {
  if (d.length > (d.startsWith("0") ? 11 : 10)) return null;
  return d.startsWith("0")
    ? [d.slice(0, 4), d.slice(4, 7), d.slice(7)].filter(Boolean).join(" ")
    : grupos334(d);
};
