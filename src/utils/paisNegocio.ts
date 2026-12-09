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

// Solo Colombia tiene la lista oficial de departamentos y municipios (DIVIPOLA);
// en los demás países el estado y la ciudad se escriben a mano
export const usaListaOficial = (pais: string) => pais === "CO";

// Centro del mapa del país; uno sin datos usa el de Colombia
export const centroMapa = (pais: string): CentroMapa =>
  (PAISES_NEGOCIO.find((p) => p.codigo === pais) ?? PAISES_NEGOCIO[0]).centroMapa;

export const nombrePaisNegocio = (pais: string) =>
  PAISES_NEGOCIO.find((p) => p.codigo === pais)?.nombre ?? pais;

// Cómo se llaman la región y la ciudad: Colombia "Departamento" y "Municipio"; otro país "Estado" y "Ciudad"
export const etiquetasUbicacion = (pais: string) =>
  usaListaOficial(pais)
    ? {
        region: "Departamento",
        ciudad: "Municipio",
        ambas: "el departamento y el municipio",
        sinCiudad: "sin el municipio",
      }
    : { region: "Estado", ciudad: "Ciudad", ambas: "el estado y la ciudad", sinCiudad: "sin la ciudad" };

// Partes de la ubicación separadas por comas; fuera de Colombia se agrega el país.
// ["Caracas", "Distrito Capital"] + "VE" -> "Caracas, Distrito Capital, Venezuela"
export const textoUbicacion = (partes: (string | null | undefined)[], pais: string) =>
  [...partes, usaListaOficial(pais) ? null : nombrePaisNegocio(pais)].filter(Boolean).join(", ");
