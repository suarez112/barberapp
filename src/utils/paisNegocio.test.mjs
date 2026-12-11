// País del negocio: el campo `pais` manda; la zona horaria solo es respaldo
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  campoErrorUbicacion,
  ejemploBusquedaCliente,
  etiquetasUbicacion,
  paisDeNegocio,
  textoUbicacion,
  usaListaOficial,
} from "./paisNegocio.ts";

test("pais CO con zona de Caracas sigue siendo Colombia", () => {
  assert.equal(paisDeNegocio({ pais: "CO", zonaHoraria: "America/Caracas" }), "CO");
});

test("pais VE es Venezuela, incluso con zona de Bogotá", () => {
  assert.equal(paisDeNegocio({ pais: "VE", zonaHoraria: "America/Bogota" }), "VE");
  assert.equal(paisDeNegocio({ pais: "VE" }), "VE");
});

test("sin pais se deduce de la zona; sin nada, Colombia", () => {
  assert.equal(paisDeNegocio({ zonaHoraria: "America/Caracas" }), "VE");
  assert.equal(paisDeNegocio({ pais: null, zonaHoraria: "America/Bogota" }), "CO");
  assert.equal(paisDeNegocio({ pais: "", zonaHoraria: "America/Caracas" }), "VE");
  assert.equal(paisDeNegocio(null), "CO");
});

test("Colombia y Venezuela tienen lista oficial; los demás países, texto libre", () => {
  assert.equal(usaListaOficial("CO"), true);
  assert.equal(usaListaOficial("VE"), true);
  assert.equal(usaListaOficial("EC"), false);
});

test("etiquetas de la ubicación según el país", () => {
  assert.deepEqual(
    [etiquetasUbicacion("CO").region, etiquetasUbicacion("CO").ciudad],
    ["Departamento", "Municipio"],
  );
  assert.deepEqual([etiquetasUbicacion("VE").region, etiquetasUbicacion("VE").ciudad], ["Estado", "Municipio"]);
  assert.deepEqual([etiquetasUbicacion("EC").region, etiquetasUbicacion("EC").ciudad], ["Estado", "Ciudad"]);
});

test("fuera de Colombia la ubicación lleva el país", () => {
  assert.equal(textoUbicacion(["LIBERTADOR", "DISTRITO CAPITAL"], "VE"), "LIBERTADOR, DISTRITO CAPITAL, Venezuela");
  assert.equal(textoUbicacion(["MEDELLÍN", "ANTIOQUIA"], "CO"), "MEDELLÍN, ANTIOQUIA");
});

test("el ejemplo del buscador de clientes sigue el país del negocio", () => {
  assert.equal(ejemploBusquedaCliente("CO"), "ej: Juan o 300 123");
  assert.equal(ejemploBusquedaCliente("VE"), "ej: Juan o 414 123");
  assert.equal(ejemploBusquedaCliente("MX"), "ej: Juan o 123");
  assert.equal(ejemploBusquedaCliente(""), "ej: Juan o 123");
});

test("los dígitos del ejemplo encuentran un teléfono guardado de ese país (E.164)", () => {
  const digitos = (pais) => ejemploBusquedaCliente(pais).replace(/\D/g, "");
  assert.ok("573001234567".includes(digitos("CO")));
  assert.ok("584141234567".includes(digitos("VE")));
  assert.ok(!"584141234567".includes("0414123"));
});

test("el error 400 de la lista oficial va al campo que corresponde", () => {
  assert.equal(campoErrorUbicacion("El estado no está en la lista oficial"), "departamento");
  assert.equal(campoErrorUbicacion("El departamento no es un departamento de Colombia"), "departamento");
  assert.equal(campoErrorUbicacion("La ciudad no es un municipio de ese estado"), "ciudad");
  assert.equal(campoErrorUbicacion("La ciudad no es un municipio de ese departamento"), "ciudad");
  assert.equal(campoErrorUbicacion("El campo \"código del negocio\" es obligatorio"), null);
});
