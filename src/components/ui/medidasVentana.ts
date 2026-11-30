import { ANCHO_PANEL_ANCHO } from "../layout/anchosPanel";

// Medidas compartidas por las ventanas (VentanaFormulario, listas del Desplegable) y por la opción
// marcada de los selectores (Desplegable, Selector, SelectorDias). Cambiarlas aquí las cambia en todos.

// Desde este ancho la ventana va centrada; en un celular sube desde abajo como hoja
export const ANCHO_CENTRADA = 600;

// Desde este ancho (web) la lista del Desplegable se abre pegada al campo; por debajo, hoja desde
// abajo. Es el mismo ancho desde el que el panel deja de verse como en el celular.
export const ANCHO_LISTA_ANCLADA = ANCHO_PANEL_ANCHO;

// Esquinas superiores de la hoja que sube desde abajo (celular)
export const RADIO_HOJA = 20;

// Opción marcada (seleccionada, con foco o con el mouse encima): esquinas redondeadas y separada
// del borde del contenedor por MARGEN_SELECCION. El contenedor usa RADIO_CONTENEDOR para que sus
// esquinas y las de la opción queden concéntricas.
export const RADIO_SELECCION = 8;
export const MARGEN_SELECCION = 4;
export const RADIO_CONTENEDOR = RADIO_SELECCION + MARGEN_SELECCION;
