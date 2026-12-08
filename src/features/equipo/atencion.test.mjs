// Pruebas de los estados de una atención pendiente de pago (npm test)
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  atencionesDe,
  avisoAtencion,
  elegirResultado,
  escribirMarca,
  etiquetaAtencion,
  leerMarca,
  pagoDeAtencion,
  separarEquipo,
  textosResultado,
  tituloBotonPago,
} from "./pendientes.ts";

const pago = (estado) => ({ referencia: "AGD-7", monto: 15000, moneda: "COP", estado });

test("la atención pendiente sigue con los activos y trae su orden aparte", () => {
  const ana = { id: "1", estado: "activo", pago: null };
  const eva = { id: "2", estado: "atencion_pendiente_pago", pago: pago("pendiente") };
  const luis = { id: "3", estado: "pendiente_pago", pago: pago("pendiente") };
  const { activos, pendientes } = separarEquipo([ana, eva, luis]);
  assert.deepEqual(activos.map((m) => m.id), ["1", "2"]);
  assert.deepEqual(pendientes.map((m) => m.id), ["3"]);
  assert.deepEqual(atencionesDe([ana, eva, luis]), { 2: pago("pendiente") });
});

test("sin estado de atención o sin orden no hay atención pendiente", () => {
  assert.equal(pagoDeAtencion({ estado: "activo", pago: null }), null);
  assert.equal(pagoDeAtencion({ estado: "atencion_pendiente_pago", pago: null }), null);
  assert.equal(pagoDeAtencion({ estado: "pendiente_pago", pago: pago("pendiente") }), null);
});

test("etiqueta y botón de la atención según el estado del pago", () => {
  assert.equal(etiquetaAtencion(pago("pendiente"), true), "Atención pendiente de pago");
  assert.equal(etiquetaAtencion(pago("rechazada"), true), "Pago rechazado");
  assert.equal(etiquetaAtencion(pago("anulada"), true), "Pago anulado");
  // En el celular no se habla de dinero
  assert.equal(etiquetaAtencion(pago("rechazada"), false), "Pendiente de activación");
  assert.equal(tituloBotonPago(pago("pendiente")), "PAGAR");
  assert.equal(tituloBotonPago(pago("rechazada")), "REINTENTAR");
});

test("aviso antes de empezar a atender con cargo", () => {
  assert.match(avisoAtencion("Eva", { cargoHoy: 15000 }), /^Eva empezará a atender clientes cuando se confirme el pago\./);
  assert.match(avisoAtencion("Tú", { cargoHoy: 15000 }), /^Empezarás a atender clientes cuando se confirme el pago\. Mientras tanto sigues/);
  assert.equal(avisoAtencion("Eva", { cargoHoy: null }), "");
  assert.match(avisoAtencion("Eva", null), /Si hay un cobro ahora, Eva empezará/);
});

test("la marca del navegador guarda tipo y nombre, y lee las viejas", () => {
  assert.deepEqual(leerMarca(escribirMarca("atencion", "Eva")), { tipo: "atencion", nombre: "Eva" });
  assert.deepEqual(leerMarca("Luis"), { tipo: "profesional", nombre: "Luis" });
  assert.equal(leerMarca(null), null);
  assert.equal(leerMarca("{roto"), null);
});

test("el tipo del backend manda sobre la marca del navegador", () => {
  const marca = { tipo: "atencion", nombre: "Eva" };
  assert.equal(elegirResultado("plan", marca), null);
  assert.deepEqual(elegirResultado("cargo_profesional", marca), marca);
  assert.deepEqual(elegirResultado("cargo_profesional", null), { tipo: "cargo", nombre: null });
  // Sin tipo (backend anterior) decide la marca
  assert.deepEqual(elegirResultado(undefined, marca), marca);
  assert.equal(elegirResultado(undefined, null), null);
});

test("textos del resultado de una atención", () => {
  const eva = { tipo: "atencion", nombre: "Eva" };
  assert.deepEqual(textosResultado("aprobado", eva), { titulo: "¡Pago aprobado!", mensaje: "Eva ya atiende clientes." });
  assert.match(textosResultado("pendiente", eva).mensaje, /Eva empezará a atender clientes cuando Wompi confirme/);
  const rechazado = textosResultado("rechazado", eva);
  assert.equal(rechazado.titulo, "Pago rechazado");
  assert.match(rechazado.mensaje, /No se cobró nada\. Eva sigue en el equipo sin atender clientes/);
  // Profesional nuevo: los textos de siempre
  assert.match(textosResultado("aprobado", { tipo: "profesional", nombre: "Luis" }).mensaje, /Luis ya está activo/);
  // Cargo sin nombre: texto general
  assert.match(textosResultado("aprobado", { tipo: "cargo", nombre: null }).mensaje, /El profesional ya puede atender/);
});
