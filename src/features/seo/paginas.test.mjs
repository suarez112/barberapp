// Pruebas de los metadatos por ruta web y del mapa del sitio (npm test)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { jsonLdDeRuta, metaDeRuta, RUTAS_SITEMAP, SITIO } from "./paginas.ts";

const ALIAS = {
  "/terminos": "/legales/terminos",
  "/aviso-privacidad": "/legales/aviso-privacidad",
  "/politica-de-datos": "/legales/politica-de-datos",
};

const PRIVADAS = [
  "/login",
  "/recuperar-clave",
  "/mis-negocios",
  "/mis-citas",
  "/cuenta-cliente",
  "/pagar",
  "/pagar/resultado",
  "/admin",
  "/panel",
  "/superadmin",
];

test("cada ruta pública tiene su dirección oficial, también con barra final", () => {
  for (const ruta of RUTAS_SITEMAP) {
    const datos = metaDeRuta(ruta);
    assert.equal(datos.canonica, `${SITIO}${ruta}`, ruta);
    if (ruta !== "/") assert.equal(metaDeRuta(`${ruta}/`).canonica, `${SITIO}${ruta}`, `${ruta}/`);
  }
});

test("las rutas cortas comparten título, descripción y dirección oficial con la del Centro legal", () => {
  for (const [corta, oficial] of Object.entries(ALIAS)) {
    assert.deepEqual(metaDeRuta(corta), metaDeRuta(oficial), corta);
    assert.equal(metaDeRuta(corta).canonica, `${SITIO}${oficial}`, corta);
  }
});

test("las rutas privadas no tienen dirección oficial (noindex)", () => {
  for (const ruta of PRIVADAS) {
    const datos = metaDeRuta(ruta);
    assert.ok(datos, ruta);
    assert.equal(datos.canonica, null, ruta);
    assert.ok(datos.titulo.length > 0, ruta);
  }
});

test("public/sitemap.xml tiene exactamente las rutas públicas del módulo", () => {
  const xml = readFileSync(new URL("../../../public/sitemap.xml", import.meta.url), "utf8");
  const enSitemap = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const esperadas = RUTAS_SITEMAP.map((ruta) => `${SITIO}${ruta}`);
  assert.deepEqual(enSitemap, esperadas);
});

test("/cliente sin código no se indexa; con código sí, con dirección oficial /cliente", () => {
  for (const codigo of [undefined, null, "", "   "]) {
    const datos = metaDeRuta("/cliente", codigo);
    assert.equal(datos.canonica, null, String(codigo));
    assert.equal(datos.titulo, "Reservar cita – Agendality");
  }
  assert.equal(metaDeRuta("/cliente", "INFINITY").canonica, `${SITIO}/cliente`);
  assert.equal(metaDeRuta("/cliente/", "INFINITY").canonica, `${SITIO}/cliente`);
  assert.ok(!RUTAS_SITEMAP.includes("/cliente"));
});

test("el código solo cambia /cliente", () => {
  assert.equal(metaDeRuta("/acerca-de").canonica, `${SITIO}/acerca-de`);
  assert.deepEqual(metaDeRuta("/registro", "INFINITY"), metaDeRuta("/registro"));
  assert.equal(metaDeRuta("/INFINITY"), null);
});

test("JSON-LD de inicio: JSON válido con los campos esperados", () => {
  const d = JSON.parse(jsonLdDeRuta("/"));
  assert.equal(d["@context"], "https://schema.org");
  assert.equal(d["@type"], "SoftwareApplication");
  assert.equal(d.name, "Agendality");
  assert.equal(d.url, `${SITIO}/`);
  assert.equal(d.description, metaDeRuta("/").descripcion);
  assert.equal(d.applicationCategory, "BusinessApplication");
  assert.equal(d.operatingSystem, "Web");
  assert.equal(d.inLanguage, "es");
  for (const campo of ["publisher", "creator"]) {
    assert.deepEqual(d[campo], { "@type": "Organization", name: "Agendality", url: `${SITIO}/` });
  }
});

test("JSON-LD no incluye precios, valoraciones ni reseñas", () => {
  const texto = jsonLdDeRuta("/");
  for (const prohibido of ["offers", "price", "aggregateRating", "review"]) {
    assert.ok(!texto.includes(prohibido), prohibido);
  }
});

test("JSON-LD solo se genera para la página de inicio", () => {
  assert.ok(jsonLdDeRuta("/"));
  for (const ruta of [...PRIVADAS, "/registro", "/legales", "/pqrs", "/cliente", "/INFINITY"]) {
    assert.equal(jsonLdDeRuta(ruta), null, ruta);
  }
});
