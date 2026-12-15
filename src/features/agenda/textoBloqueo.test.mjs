// Pruebas de la etiqueta de la franja "Bloqueado" de la Agenda (npm test)
import assert from "node:assert/strict";
import { test } from "node:test";
import { horasCortas, textoFranjaBloqueo } from "./textoBloqueo.ts";

const m = (hhmm) => {
  const [h, mm] = hhmm.split(":").map(Number);
  return h * 60 + mm;
};

test("horas reales del bloqueo, con AM/PM una vez si es el mismo", () => {
  assert.equal(horasCortas(m("12:45"), m("13:00")), "12:45 – 1:00 PM");
  assert.equal(horasCortas(m("11:30"), m("13:00")), "11:30 AM – 1:00 PM");
  assert.equal(horasCortas(m("09:05"), m("10:00")), "9:05 – 10:00 AM");
});

test("con espacio: 'Bloqueado · 12:45 – 1:00 PM' y las horas también en la descripción accesible", () => {
  const t = textoFranjaBloqueo({ ini: m("12:45"), fin: m("13:00"), todoElDia: false, ancho: 300, alto: 20 });
  assert.deepEqual(t, { visible: "Bloqueado · 12:45 – 1:00 PM", accesible: "Bloqueado, 12:45 – 1:00 PM" });
});

test("angosta y alta: las horas van en una segunda línea", () => {
  const t = textoFranjaBloqueo({ ini: m("12:45"), fin: m("13:00"), todoElDia: false, ancho: 140, alto: 60 });
  assert.equal(t.visible, "Bloqueado\n12:45 – 1:00 PM");
});

test("muy corta: solo 'Bloqueado', con las horas en la descripción accesible", () => {
  const t = textoFranjaBloqueo({ ini: m("12:45"), fin: m("13:00"), todoElDia: false, ancho: 140, alto: 20 });
  assert.deepEqual(t, { visible: "Bloqueado", accesible: "Bloqueado, 12:45 – 1:00 PM" });
});

test("día completo: 'todo el día'", () => {
  const t = textoFranjaBloqueo({ ini: 0, fin: 1440, todoElDia: true, ancho: 300, alto: 400 });
  assert.deepEqual(t, { visible: "Bloqueado · todo el día", accesible: "Bloqueado todo el día" });
});
