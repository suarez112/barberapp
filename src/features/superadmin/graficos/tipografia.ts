// Tipografía común de los gráficos. El contenedor de un <svg> no tiene fuente propia (heredaría la
// del navegador, Times New Roman), así que el <svg> fija la misma que react-native-web usa en sus
// <Text> y cada <text> la hereda con fontFamily="inherit".
export const FUENTE_GRAFICO =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

// Estilo del <svg>: fuente de la app y cifras de ancho fijo
export const ESTILO_SVG = {
  display: "block",
  touchAction: "pan-y",
  fontFamily: FUENTE_GRAFICO,
  fontVariantNumeric: "tabular-nums",
} as const;

// Tamaño de las etiquetas de los ejes y de las barras (igual que los datos de la tarjeta, 13)
export const TAM_ETIQUETA = 13;

// Ancho aproximado de un texto de ejes, para reservarle sitio y que no se corte
export const anchoTexto = (texto: string) => Math.ceil(texto.length * TAM_ETIQUETA * 0.6);
