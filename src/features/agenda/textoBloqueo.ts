// Texto de la franja "Bloqueado" de la línea de tiempo. Módulo puro (npm test). Minutos desde la medianoche.

// 765 -> { hora: "12:45", periodo: "PM" }
const partes = (total: number) => {
  const h24 = Math.floor(total / 60) % 24;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return { hora: `${h12}:${String(total % 60).padStart(2, "0")}`, periodo: h24 >= 12 ? "PM" : "AM" };
};

// "12:45 – 1:00 PM"; con distinto AM/PM, "11:30 AM – 1:00 PM"
export const horasCortas = (ini: number, fin: number) => {
  const a = partes(ini);
  const b = partes(fin);
  return a.periodo === b.periodo
    ? `${a.hora} – ${b.hora} ${b.periodo}`
    : `${a.hora} ${a.periodo} – ${b.hora} ${b.periodo}`;
};

// Ancho aproximado de un texto en negrita de 12 px más el relleno de la etiqueta (6 px por lado).
// Se estima un poco de más para no cortar letras.
const ANCHO_LETRA = 7.2;
const RELLENO = 12;
const ALTO_LINEA = 16;
const cabe = (texto: string, ancho: number) => texto.length * ANCHO_LETRA + RELLENO <= ancho;

// Qué se ve en la franja según su tamaño: "Bloqueado · 12:45 – 1:00 PM" si cabe en una línea; si no
// y hay alto para dos, las horas debajo; si no, solo "Bloqueado". La descripción accesible siempre
// lleva las horas.
export const textoFranjaBloqueo = (e: {
  ini: number;
  fin: number;
  todoElDia: boolean;
  ancho: number;
  alto: number;
}) => {
  const horas = e.todoElDia ? "todo el día" : horasCortas(e.ini, e.fin);
  const accesible = e.todoElDia ? "Bloqueado todo el día" : `Bloqueado, ${horas}`;
  const enUnaLinea = `Bloqueado · ${horas}`;
  if (cabe(enUnaLinea, e.ancho)) return { visible: enUnaLinea, accesible };
  if (e.alto >= 2 * ALTO_LINEA + 4 && cabe(horas, e.ancho)) return { visible: `Bloqueado\n${horas}`, accesible };
  return { visible: "Bloqueado", accesible };
};
