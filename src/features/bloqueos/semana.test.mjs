// Semana mostrada en Bloqueos: se ancla a la fecha del negocio (npm test)
import assert from "node:assert/strict";
import { test } from "node:test";
import { lunesDeFecha } from "./semana.ts";

const partes = (d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()];

test("el lunes sale de los componentes de la fecha del negocio, sin correr el día", () => {
  assert.deepEqual(partes(lunesDeFecha("2026-12-10")), [2026, 12, 7]); // jueves
  assert.deepEqual(partes(lunesDeFecha("2026-12-07")), [2026, 12, 7]); // lunes
  assert.deepEqual(partes(lunesDeFecha("2026-12-13")), [2026, 12, 7]); // domingo
  assert.deepEqual(partes(lunesDeFecha("2027-01-01")), [2026, 12, 28]); // cruza de año
});
