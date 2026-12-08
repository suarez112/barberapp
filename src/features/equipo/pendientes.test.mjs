// Pruebas de los estados de un profesional pendiente de pago (npm test)
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  avisoActivacion,
  clavePagoProfesional,
  esUrlPagoSegura,
  etiquetaPendiente,
  fusionarActivos,
  resultadoCargo,
  seCobraAlCrear,
  separarEquipo,
  textoMontoPendiente,
  tituloBotonPago,
} from "./pendientes.ts";

const pago = (estado) => ({ referencia: "AGD-1", monto: 15000, moneda: "COP", estado });

test("separarEquipo deja a los pendientes fuera de los activos", () => {
  const ana = { id: "1", estado: "activo", pago: null };
  const luis = { id: "2", estado: "pendiente_pago", pago: pago("pendiente") };
  const viejo = { id: "3" }; // respuesta sin estado (backend anterior): cuenta como activo
  const { activos, pendientes } = separarEquipo([ana, luis, viejo]);
  assert.deepEqual(activos.map((m) => m.id), ["1", "3"]);
  assert.deepEqual(pendientes.map((m) => m.id), ["2"]);
});

test("separarEquipo no trata como pendiente a quien no trae pago", () => {
  const { activos, pendientes } = separarEquipo([{ id: "1", estado: "pendiente_pago", pago: null }]);
  assert.equal(pendientes.length, 0);
  assert.equal(activos.length, 1);
});

test("etiqueta y botón según el estado del pago", () => {
  assert.equal(etiquetaPendiente(pago("pendiente"), true), "Pendiente de pago");
  assert.equal(tituloBotonPago(pago("pendiente")), "PAGAR");
  assert.equal(etiquetaPendiente(pago("rechazada"), true), "Pago rechazado");
  assert.equal(tituloBotonPago(pago("rechazada")), "REINTENTAR");
  assert.equal(etiquetaPendiente(pago("anulada"), true), "Pago anulado");
  assert.equal(tituloBotonPago(pago("anulada")), "REINTENTAR");
});

test("en el celular la etiqueta no habla de pago", () => {
  assert.equal(etiquetaPendiente(pago("rechazada"), false), "Pendiente de activación");
});

test("monto del cargo con miles separados", () => {
  assert.equal(textoMontoPendiente(pago("pendiente")), "Cargo: $15.000 COP");
});

test("solo se sigue a la pasarela por https", () => {
  assert.equal(esUrlPagoSegura("https://checkout.wompi.co/p/?x=1"), true);
  assert.equal(esUrlPagoSegura("http://checkout.wompi.co"), false);
  assert.equal(esUrlPagoSegura("javascript:alert(1)"), false);
  assert.equal(esUrlPagoSegura(undefined), false);
});

test("el aviso antes de crear dice que queda activo al confirmar el pago", () => {
  assert.match(avisoActivacion("Luis", { cargoHoy: 15000 }), /Luis quedará activo cuando se confirme el pago/);
  assert.equal(avisoActivacion("Luis", { cargoHoy: null }), "");
  assert.match(avisoActivacion("Luis", null), /Si hay un cobro ahora, Luis quedará activo/);
  assert.equal(seCobraAlCrear({ cargoHoy: 15000 }), true);
  assert.equal(seCobraAlCrear({ cargoHoy: null }), false);
  assert.equal(seCobraAlCrear(null), false);
});

test("resultado del cargo al volver de la pasarela", () => {
  assert.deepEqual(resultadoCargo("aprobado", "Luis"), {
    titulo: "¡Pago aprobado!",
    mensaje: "Luis ya está activo en tu equipo.",
  });
  assert.equal(resultadoCargo("pendiente", "Luis").titulo, "Pago pendiente");
  const rechazado = resultadoCargo("rechazado", "Luis");
  assert.equal(rechazado.titulo, "Pago rechazado");
  assert.match(rechazado.mensaje, /No se cobró nada\. Luis sigue pendiente de pago/);
});

test("la clave del recordatorio incluye la referencia", () => {
  assert.equal(clavePagoProfesional("AGD-9"), "pagoProfesional:AGD-9");
});

test("los activos refrescados reemplazan por id a los guardados y se suman los nuevos", () => {
  const prev = [
    { id: "a", nombre: "Ana", atiendeClientes: false },
    { id: "b", nombre: "Beto", atiendeClientes: true },
  ];
  const activos = [
    { id: "a", nombre: "Ana", atiendeClientes: true },
    { id: "c", nombre: "Carla", atiendeClientes: true },
  ];
  assert.deepEqual(fusionarActivos(prev, activos), [
    { id: "a", nombre: "Ana", atiendeClientes: true },
    { id: "b", nombre: "Beto", atiendeClientes: true },
    { id: "c", nombre: "Carla", atiendeClientes: true },
  ]);
  assert.equal(fusionarActivos(prev, []), prev, "sin activos la lista no cambia");
});
