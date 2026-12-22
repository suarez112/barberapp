// País del negocio (código ISO de 2 letras). Sin imports de la app: se prueba con `npm test`.
// Hoy se registran negocios de Colombia (por defecto) y Venezuela.

export const PAIS_NEGOCIO_POR_DEFECTO = "CO";

export type CentroMapa = { latitude: number; longitude: number; zoom: number };

export type PaisNegocio = {
  codigo: string;
  nombre: string;
  // Zona horaria que el backend le asigna al registrarse (ZONA_POR_PAIS)
  zona: string;
  // Donde arranca el mapa de "Ubicación" cuando el negocio aún no tiene pin (vista del país)
  centroMapa: CentroMapa;
};

export const PAISES_NEGOCIO: PaisNegocio[] = [
  {
    codigo: "CO",
    nombre: "Colombia",
    zona: "America/Bogota",
    centroMapa: { latitude: 4.6, longitude: -74.1, zoom: 5 },
  },
  {
    codigo: "VE",
    nombre: "Venezuela",
    zona: "America/Caracas",
    // Caracas
    centroMapa: { latitude: 10.48, longitude: -66.9, zoom: 6 },
  },
];

// País del negocio: el campo `pais` que envía el backend; la zona horaria solo es respaldo
// si no viene (respuestas antiguas). Un negocio "CO" con zona de Caracas sigue siendo Colombia.
// Sin datos: Colombia.
export const paisDeNegocio = (
  negocio?: { pais?: string | null; zonaHoraria?: string | null } | null,
): string => {
  const pais = negocio?.pais?.trim().toUpperCase();
  if (pais && /^[A-Z]{2}$/.test(pais)) return pais;
  return PAISES_NEGOCIO.find((p) => p.zona === negocio?.zonaHoraria)?.codigo ?? PAIS_NEGOCIO_POR_DEFECTO;
};

// Colombia (DIVIPOLA) y Venezuela (INE) tienen lista oficial: departamento o estado y municipio
// se eligen de GET /ubicaciones?pais=. En los demás países el estado y la ciudad se escriben a mano
export const usaListaOficial = (pais: string) => pais === "CO" || pais === "VE";

// Centro del mapa del país; uno sin datos usa el de Colombia
export const centroMapa = (pais: string): CentroMapa =>
  (PAISES_NEGOCIO.find((p) => p.codigo === pais) ?? PAISES_NEGOCIO[0]).centroMapa;

// Ejemplo (placeholder) del buscador de clientes. El backend busca los dígitos escritos dentro del
// teléfono guardado en E.164 (+57 300…, +58 414…), por eso el de Venezuela va sin el 0 inicial:
// "0414 123" no encontraría a nadie. Otro país: un ejemplo sin indicativo ni prefijo de un país.
export const ejemploBusquedaCliente = (pais: string) =>
  pais === "CO" ? "ej: Juan o 300 123" : pais === "VE" ? "ej: Juan o 414 123" : "ej: Juan o 123";

export const nombrePaisNegocio = (pais: string) =>
  PAISES_NEGOCIO.find((p) => p.codigo === pais)?.nombre ?? pais;

// Cómo se llaman la región y la ciudad: Colombia "Departamento" y "Municipio";
// Venezuela "Estado" y "Municipio"; otro país "Estado" y "Ciudad"
export const etiquetasUbicacion = (pais: string) =>
  pais === "CO"
    ? {
        region: "Departamento",
        ciudad: "Municipio",
        ambas: "el departamento y el municipio",
        sinCiudad: "sin el municipio",
      }
    : pais === "VE"
      ? { region: "Estado", ciudad: "Municipio", ambas: "el estado y el municipio", sinCiudad: "sin el municipio" }
      : { region: "Estado", ciudad: "Ciudad", ambas: "el estado y la ciudad", sinCiudad: "sin la ciudad" };

// Partes de la ubicación separadas por comas; fuera de Colombia se agrega el país.
// ["LIBERTADOR", "DISTRITO CAPITAL"] + "VE" -> "LIBERTADOR, DISTRITO CAPITAL, Venezuela"
export const textoUbicacion = (partes: (string | null | undefined)[], pais: string) =>
  [...partes, pais === "CO" ? null : nombrePaisNegocio(pais)].filter(Boolean).join(", ");

// Campo de un 400 de la lista oficial (backend: ubicacionOficial), para mostrarlo debajo de él.
// "El estado no está en la lista oficial" o "El departamento no es un departamento de Colombia"
// -> departamento; "La ciudad no es un municipio de ese estado|departamento" -> ciudad
export const campoErrorUbicacion = (mensaje: string): "departamento" | "ciudad" | null =>
  /^La ciudad no es un municipio de ese /.test(mensaje)
    ? "ciudad"
    : /^El (estado no está en la lista oficial|departamento no es un departamento de )/.test(mensaje)
      ? "departamento"
      : null;
