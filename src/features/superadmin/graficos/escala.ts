// Escala "linda" del eje Y: primero se elige el paso (1, 2, 2,5 o 5 por una potencia de 10) y de
// ahí salen el tope y las marcas. Así nunca aparecen marcas como $666.667 o 3 y 7.
// Con `enteros` (conteos) el paso nunca baja de 1 ni usa 2,5 en las unidades.

const MULTIPLOS = [1, 2, 2.5, 5, 10];

export type Escala = { tope: number; paso: number; marcas: number[] };

export function escalaLinda(maximo: number, { enteros = false, marcas = 4 } = {}): Escala {
  if (!(maximo > 0)) {
    // Sin datos: un eje corto de 0 a `marcas` (o a 1 en pesos)
    const paso = enteros ? 1 : 0.25;
    return { tope: paso * marcas, paso, marcas: Array.from({ length: marcas + 1 }, (_, i) => i * paso) };
  }
  const crudo = maximo / marcas;
  const potencia = 10 ** Math.floor(Math.log10(crudo));
  let paso = 0;
  for (const m of MULTIPLOS) {
    const candidato = m * potencia;
    // 2,5 por una potencia menor que 10 deja decimales en un conteo
    if (enteros && !Number.isInteger(candidato)) continue;
    if (candidato >= crudo) {
      paso = candidato;
      break;
    }
  }
  if (enteros) paso = Math.max(1, paso);
  const tope = Math.ceil(maximo / paso) * paso;
  const cuantas = Math.round(tope / paso);
  return { tope, paso, marcas: Array.from({ length: cuantas + 1 }, (_, i) => i * paso) };
}
