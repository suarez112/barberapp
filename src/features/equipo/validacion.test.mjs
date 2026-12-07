// Pruebas de las reglas de los formularios de Equipo (npm test)
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  campoDelError,
  erroresIntegrante,
  erroresMiPerfil,
  MENSAJE_PORCENTAJE,
  MENSAJE_USUARIO,
  usuarioValido,
} from "./validacion.ts";

const CLAVE = { valida: (c) => c === "Clave#2026", mensaje: "clave inválida" };
const opciones = (extra = {}) => ({
  enEdicion: false,
  conComision: true,
  porcentajePorDefecto: 50,
  clave: CLAVE,
  ...extra,
});
const campos = (extra = {}) => ({
  nombre: "PRUEBA Carlos",
  usuario: "carlos.gomez",
  clave: "Clave#2026",
  especialidad: "",
  porcentaje: "",
  ...extra,
});

test("usuario: 3 a 60 caracteres con letras, números, punto, guion o guion bajo (regla del backend)", () => {
  assert.equal(usuarioValido("abc"), true);
  assert.equal(usuarioValido("a.b-c_9"), true);
  assert.equal(usuarioValido("a".repeat(60)), true);
  assert.equal(usuarioValido("ab"), false);
  assert.equal(usuarioValido("a"), false);
  assert.equal(usuarioValido("a".repeat(61)), false);
  assert.equal(usuarioValido("carlos gómez"), false);
  assert.equal(usuarioValido("josé"), false);
  assert.equal(usuarioValido("a@b"), false);
});

test("nuevo integrante: un usuario de 1 carácter falla en el campo usuario", () => {
  assert.deepEqual(erroresIntegrante(campos({ usuario: "a" }), opciones()), { usuario: MENSAJE_USUARIO });
});

test("nuevo integrante: datos válidos no dan errores", () => {
  assert.deepEqual(erroresIntegrante(campos(), opciones()), {});
});

test("nuevo integrante: campos vacíos piden nombre, usuario y contraseña", () => {
  const e = erroresIntegrante(campos({ nombre: " ", usuario: "", clave: "" }), opciones());
  assert.deepEqual(Object.keys(e).sort(), ["clave", "nombre", "usuario"]);
});

test("contraseña: inválida da el mensaje de la regla; al editar, vacía no cambia y no falla", () => {
  assert.equal(erroresIntegrante(campos({ clave: "corta" }), opciones()).clave, "clave inválida");
  assert.deepEqual(erroresIntegrante(campos({ clave: "" }), opciones({ enEdicion: true })), {});
});

test("nombre y especialidad: máximo 100 caracteres", () => {
  const e = erroresIntegrante(campos({ nombre: "n".repeat(101), especialidad: "e".repeat(101) }), opciones());
  assert.deepEqual(Object.keys(e).sort(), ["especialidad", "nombre"]);
});

test("comisión: de 0 a 100 solo si el plan tiene comisiones; vacía = valor por defecto", () => {
  assert.equal(erroresIntegrante(campos({ porcentaje: "101" }), opciones()).porcentaje, MENSAJE_PORCENTAJE);
  assert.equal(erroresIntegrante(campos({ porcentaje: "x" }), opciones()).porcentaje, MENSAJE_PORCENTAJE);
  assert.deepEqual(erroresIntegrante(campos({ porcentaje: "101" }), opciones({ conComision: false })), {});
  assert.deepEqual(erroresIntegrante(campos({ porcentaje: "" }), opciones()), {});
});

test("mi perfil: pide el nombre, sin usuario ni contraseña", () => {
  const o = { conComision: false, porcentajePorDefecto: 50 };
  assert.deepEqual(erroresMiPerfil({ nombre: "", especialidad: "", porcentaje: "" }, o), {
    nombre: "Escribe tu nombre como lo verán tus clientes.",
  });
  assert.deepEqual(erroresMiPerfil({ nombre: "PRUEBA Ana", especialidad: "", porcentaje: "" }, o), {});
});

test("400 del backend: se identifica el campo por su mensaje, solo si se ve en el formulario", () => {
  const todos = ["nombre", "usuario", "clave", "especialidad", "porcentaje"];
  assert.equal(
    campoDelError("El usuario debe tener entre 3 y 60 caracteres: letras, números, punto, guion o guion bajo", todos),
    "usuario",
  );
  assert.equal(campoDelError('El campo "usuario" es obligatorio', todos), "usuario");
  assert.equal(
    campoDelError(
      "La contraseña debe tener entre 8 y 64 caracteres e incluir una mayúscula, una minúscula, un número y un carácter especial",
      todos,
    ),
    "clave",
  );
  assert.equal(campoDelError('El campo "nombre" admite máximo 100 caracteres', todos), "nombre");
  assert.equal(campoDelError('El campo "especialidad" admite máximo 100 caracteres', todos), "especialidad");
  assert.equal(campoDelError("El porcentaje de ganancia debe ser un número entre 0 y 100", todos), "porcentaje");
  assert.equal(campoDelError("Envía al menos un dato para actualizar", todos), null);
  assert.equal(campoDelError('El campo "usuario" es obligatorio', ["nombre"]), null);
});
