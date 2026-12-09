import { useEffect } from "react";
import { Platform } from "react-native";
import { metaDeRuta, SITIO } from "./paginas";

// Busca la etiqueta (o la crea) y le pone el valor; null la quita
function fijar(selector: string, crear: () => HTMLElement, atributo: string, valor: string | null) {
  let el = document.head.querySelector<HTMLElement>(selector);
  if (valor === null) {
    el?.remove();
    return;
  }
  if (!el) {
    el = crear();
    document.head.appendChild(el);
  }
  el.setAttribute(atributo, valor);
}

const meta = (clave: "name" | "property", nombre: string, valor: string | null) =>
  fijar(
    `meta[${clave}="${nombre}"]`,
    () => {
      const m = document.createElement("meta");
      m.setAttribute(clave, nombre);
      return m;
    },
    "content",
    valor,
  );

const canonica = (url: string | null) =>
  fijar(
    'link[rel="canonical"]',
    () => {
      const l = document.createElement("link");
      l.setAttribute("rel", "canonical");
      return l;
    },
    "href",
    url,
  );

// Solo web: título, descripción, dirección oficial, noindex y vista previa de la ruta actual.
// Cambia las etiquetas que ya trae public/index.html en vez de duplicarlas.
export function useMetaPagina(ruta: string, codigo?: string | null) {
  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    const datos = metaDeRuta(ruta, codigo);
    // Ruta desconocida (página no encontrada): su pantalla pone el título; no se indexa
    if (!datos) {
      canonica(null);
      meta("name", "robots", "noindex");
      return;
    }
    document.title = datos.titulo;
    meta("name", "description", datos.descripcion);
    meta("property", "og:title", datos.titulo);
    meta("property", "og:description", datos.descripcion);
    meta("property", "og:url", datos.canonica ?? `${SITIO}/`);
    meta("name", "twitter:title", datos.titulo);
    meta("name", "twitter:description", datos.descripcion);
    canonica(datos.canonica);
    meta("name", "robots", datos.canonica ? null : "noindex");
  }, [ruta, codigo]);
}
