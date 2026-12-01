import { StyleSheet, Text, View } from "react-native";
import Insignia from "@/components/ui/Insignia";
import { COLORES } from "@/theme/paleta";
import { useAppTheme } from "@/theme/ThemeProvider";
import { CifrasIngreso, IngresosPlataforma, PorMetodo, SinClasificar } from "./api";
import EstadoCarga from "./components/EstadoCarga";
import FranjaCifras from "./components/FranjaCifras";
import { formatearMes, formatearNumero, formatearPesos, METODOS_PAGO } from "./formato";
import GraficoBarras, { BarraDato } from "./graficos/GraficoBarras";
import { useColoresGrafico } from "./graficos/colores";
import GraficoColumnas from "./graficos/GraficoColumnas";
import Leyenda from "./graficos/Leyenda";
import TarjetaGrafico from "./graficos/TarjetaGrafico";
import { Carga } from "./useCargar";

// Con menos años que esto, "Ingresos por año" se muestra como cifras y no como gráfica
const ANIOS_PARA_GRAFICA = 3;

// Ingresos del Inicio: todo sale de GET /superadmin/ingresos y no se recalcula aquí.
// Con estimado = false son pagos reales (pasarela, transferencia, efectivo). Un backend anterior
// (sin el campo o con true) suma el precio de lista: entonces la sección lleva la etiqueta "Estimado".
// Lo "sin clasificar" (ingresos antiguos sin método) va en un bloque aparte y nunca se suma al total.
export default function IngresosSuperadmin({ carga }: { carga: Carga<IngresosPlataforma> }) {
  const { datos, cargando, error, recargar } = carga;
  return (
    <EstadoCarga cargando={cargando} error={error} hayDatos={datos !== null} onReintentar={recargar}>
      {datos ? <Graficos i={datos} /> : null}
    </EstadoCarga>
  );
}

const movimientos = (c: CifrasIngreso) => {
  const a = `${formatearNumero(c.activaciones)} ${c.activaciones === 1 ? "activación" : "activaciones"}`;
  const p = `${formatearNumero(c.cargosPagados)} ${c.cargosPagados === 1 ? "cargo" : "cargos"}`;
  return `${a} · ${p}`;
};

const sumar = (filas: CifrasIngreso[]) =>
  filas.reduce(
    (t, f) => ({
      bruto: t.bruto + f.bruto,
      comisionPasarela: t.comisionPasarela + f.comisionPasarela,
      neto: t.neto + f.neto,
    }),
    { bruto: 0, comisionPasarela: 0, neto: 0 },
  );

const profesionales = (n: number) => `${n} ${n === 1 ? "profesional" : "profesionales"}`;

// Grupos de 1 a 10 profesionales. Los ceros del final se juntan en una sola barra
// ("4 a 10 profesionales: 0"); los grupos con datos y los ceros intermedios se conservan.
const barrasPorProfesionales = (grupos: IngresosPlataforma["negociosPorProfesionales"]): BarraDato[] => {
  let ultimoConDatos = -1;
  grupos.forEach((g, n) => {
    if (g.negocios > 0) ultimoConDatos = n;
  });
  const cola = grupos.slice(ultimoConDatos + 1);
  const visibles = cola.length > 1 ? grupos.slice(0, ultimoConDatos + 1) : grupos;
  const barras: BarraDato[] = visibles.map((g) => ({
    etiqueta: profesionales(g.profesionales),
    valor: g.negocios,
    detalle: `${formatearNumero(g.activos)} ${g.activos === 1 ? "activo" : "activos"} · deja ${formatearPesos(g.ingresoMensual.bruto)} al mes`,
  }));
  if (cola.length > 1) {
    barras.push({
      etiqueta: `${cola[0].profesionales} a ${profesionales(cola[cola.length - 1].profesionales)}`,
      valor: 0,
    });
  }
  return barras;
};

function Graficos({ i }: { i: IngresosPlataforma }) {
  const { colors } = useAppTheme();
  const { paleta } = useColoresGrafico();
  // El color de la columna destacada sí significa algo: lo explica esta leyenda
  const leyendaColumnas = (
    <Leyenda
      items={[
        { nombre: "Ingreso bruto", color: paleta[0] },
        { nombre: "Mayor ingreso", color: paleta[5] },
      ]}
    />
  );

  const meses = i.porMes.map((m) => ({
    etiqueta: formatearMes(m.mes),
    valor: m.bruto,
    destacada: m.mes === i.mejorMes?.mes,
  }));
  const anios = i.porAnio.map((a) => ({
    etiqueta: String(a.anio),
    valor: a.bruto,
    destacada: a.anio === i.mejorAnio?.anio,
  }));
  const totalMeses = sumar(i.porMes);
  const ingresoGrupos = i.negociosPorProfesionales.reduce((t, g) => t + g.ingresoMensual.bruto, 0);
  const { mensual, anual } = i.mensualVsAnual;
  const cargos = i.cargosProporcionalesDelMes;

  const mejor = (titulo: string, valor: string, detalle: string) => (
    <View
      accessible
      accessibilityLabel={`${titulo}: ${valor}, ${detalle}`}
      style={[styles.mejor, { borderColor: colors.cardBorder }]}
    >
      <Text style={[styles.mejorTitulo, { color: colors.textSecondary }]}>★ {titulo}</Text>
      <Text style={[styles.mejorValor, { color: colors.textPrimary }]}>{valor}</Text>
      <Text style={[styles.mejorDetalle, { color: colors.textSecondary }]}>{detalle}</Text>
    </View>
  );

  return (
    <View style={styles.rejilla}>
      <View style={styles.cabecera}>
        <View style={styles.cabeceraFila}>
          <Text accessibilityRole="header" style={[styles.titulo, { color: colors.textPrimary }]}>
            Ingresos
          </Text>
          {i.estimado !== false ? <Insignia texto="ESTIMADO" color={COLORES.neutro} suave /> : null}
        </View>
        <Text style={[styles.nota, { color: colors.textSecondary }]}>
          {i.nota} Moneda: {i.moneda}.
        </Text>
      </View>

      <View style={styles.ancho}>
        <FranjaCifras
          anchoMinimo={240}
          cifras={[
            { clave: "bruto", titulo: "Ingreso bruto", valor: formatearPesos(i.bruto), detalle: `${movimientos(i)} en todo el historial` },
            {
              clave: "comision",
              titulo: "Comisión de la pasarela",
              valor: formatearPesos(i.comisionPasarela),
              detalle: "2,65 % + $700 por transacción, más IVA",
            },
            { clave: "neto", titulo: "Ingreso neto", valor: formatearPesos(i.neto), detalle: "Bruto menos la comisión" },
          ]}
        />
      </View>

      {i.porMetodo ? <ComoSePago m={i.porMetodo} /> : null}

      {i.sinClasificar && (i.sinClasificar.total > 0 || i.sinClasificar.activaciones > 0 || i.sinClasificar.cargos > 0) ? (
        <SinClasificarBloque s={i.sinClasificar} />
      ) : null}

      <TarjetaGrafico
        ancha
        titulo="Negocios por número de profesionales"
        subtitulo={`Cuántos negocios hay de 1 a 10 profesionales cobrados y cuánto deja cada grupo · ${formatearPesos(ingresoGrupos)} al mes en total`}
      >
        <GraficoBarras
          datos={barrasPorProfesionales(i.negociosPorProfesionales)}
          descripcion="Negocios por número de profesionales cobrados"
          vacio="Aún no hay negocios."
          anchoEtiqueta={230}
        />
      </TarjetaGrafico>

      <TarjetaGrafico
        ancha
        titulo="Ingresos por mes"
        subtitulo={`Últimos 12 meses · bruto ${formatearPesos(totalMeses.bruto)} · comisión ${formatearPesos(totalMeses.comisionPasarela)} · neto ${formatearPesos(totalMeses.neto)}`}
      >
        {leyendaColumnas}
        <GraficoColumnas
          datos={meses}
          descripcion={`Ingreso bruto por mes en los últimos 12 meses: ${formatearPesos(totalMeses.bruto)} en total, ${formatearPesos(totalMeses.neto)} neto`}
        />
        {i.mejorMes ? (
          mejor(
            "Mes con más ingresos",
            formatearPesos(i.mejorMes.bruto),
            `${formatearMes(i.mejorMes.mes)} · neto ${formatearPesos(i.mejorMes.neto)} · ${movimientos(i.mejorMes)}`,
          )
        ) : (
          <Text style={[styles.pie, { color: colors.textSecondary }]}>Aún no hay activaciones de planes.</Text>
        )}
      </TarjetaGrafico>

      <TarjetaGrafico
        ancha
        titulo="Ingresos por año"
        subtitulo={`Desde el primer año con movimiento · bruto ${formatearPesos(i.bruto)} · comisión ${formatearPesos(i.comisionPasarela)} · neto ${formatearPesos(i.neto)}`}
      >
        {i.porAnio.length === 0 ? (
          <Text style={[styles.pie, { color: colors.textSecondary }]}>Aún no hay activaciones de planes.</Text>
        ) : i.porAnio.length < ANIOS_PARA_GRAFICA ? (
          // Con uno o dos años una gráfica no dice más que la cifra
          <View style={styles.anios}>
            {i.porAnio.map((a) => (
              <View
                key={a.anio}
                accessible
                accessibilityLabel={`${a.anio}: ${formatearPesos(a.bruto)} bruto, neto ${formatearPesos(a.neto)}, ${movimientos(a)}`}
                style={styles.anio}
              >
                <Text style={[styles.mejorTitulo, { color: colors.textSecondary }]}>{a.anio}</Text>
                <Text style={[styles.mejorValor, { color: colors.textPrimary }]}>{formatearPesos(a.bruto)}</Text>
                <Text style={[styles.mejorDetalle, { color: colors.textSecondary }]}>
                  Neto {formatearPesos(a.neto)} · {movimientos(a)}
                </Text>
              </View>
            ))}
          </View>
        ) : (
          <>
            {leyendaColumnas}
            <GraficoColumnas
              datos={anios}
              descripcion={`Ingreso bruto por año: ${formatearPesos(i.bruto)} en total, ${formatearPesos(i.neto)} neto`}
            />
            {i.mejorAnio
              ? mejor(
                  "Año con más ingresos",
                  formatearPesos(i.mejorAnio.bruto),
                  `${i.mejorAnio.anio} · neto ${formatearPesos(i.mejorAnio.neto)} · ${movimientos(i.mejorAnio)}`,
                )
              : null}
          </>
        )}
      </TarjetaGrafico>

      <View style={styles.ancho}>
        <FranjaCifras
          anchoMinimo={240}
          cifras={[
            {
              clave: "profesionales",
              titulo: "Profesionales cobrados",
              valor: formatearNumero(i.profesionales.cobradosEnTotal),
              detalle:
                i.profesionales.promedioPorNegocio === null
                  ? "Aún no hay negocios activos"
                  : `${formatearNumero(i.profesionales.promedioPorNegocio)} en promedio por negocio activo`,
            },
            i.ingresoPromedioPorNegocio?.bruto != null
              ? {
                  clave: "promedio",
                  titulo: "Ingreso promedio por negocio",
                  valor: `${formatearPesos(i.ingresoPromedioPorNegocio.bruto)} al mes`,
                  detalle: `Neto ${formatearPesos(i.ingresoPromedioPorNegocio.neto)} al mes`,
                }
              : { clave: "promedio", titulo: "Ingreso promedio por negocio", valor: "—", detalle: "Aún no hay negocios activos" },
            {
              clave: "cargos",
              titulo: "Cargos proporcionales del mes",
              valor: formatearPesos(cargos.pendientes.total + cargos.pagados.total),
              detalle: `Pagados ${formatearNumero(cargos.pagados.cantidad)} (${formatearPesos(cargos.pagados.total)}) · pendientes ${formatearNumero(cargos.pendientes.cantidad)} (${formatearPesos(cargos.pendientes.total)})`,
            },
          ]}
        />
      </View>

      <TarjetaGrafico titulo="Mensual vs. anual" subtitulo="Negocios activos por periodo de pago">
        <GraficoBarras
          datos={[
            { etiqueta: "Mensual", valor: mensual },
            { etiqueta: "Anual", valor: anual },
          ]}
          descripcion="Negocios activos por periodo de pago"
          vacio="Aún no hay negocios activos."
        />
      </TarjetaGrafico>
    </View>
  );
}

const cantidad = (n: number, uno: string, varios: string) => `${formatearNumero(n)} ${n === 1 ? uno : varios}`;

// "Cómo se pagó": lo cobrado por cada método, tal como lo manda el backend. La cortesía no es
// ingreso: va escrita aparte, solo con cuántas hubo.
function ComoSePago({ m }: { m: PorMetodo }) {
  const { colors } = useAppTheme();
  const barras: BarraDato[] = (["pasarela", "transferencia", "efectivo"] as const).map((clave) => ({
    etiqueta: METODOS_PAGO[clave],
    valor: m[clave].monto,
    detalle: cantidad(m[clave].cantidad, "pago", "pagos"),
  }));
  return (
    <TarjetaGrafico ancha titulo="Cómo se pagó" subtitulo="Lo cobrado en todo el historial por método de pago">
      <GraficoBarras
        datos={barras}
        formatoValor={formatearPesos}
        descripcion="Ingreso cobrado por método de pago"
        vacio="Aún no hay pagos cobrados."
        anchoEtiqueta={110}
      />
      <View
        accessible
        accessibilityLabel={`Cortesía: ${cantidad(m.cortesia.cantidad, "activación", "activaciones")}, sin monto. No cuenta como ingreso.`}
        style={[styles.cortesia, { borderColor: colors.cardBorder }]}
      >
        <Text style={[styles.cortesiaNombre, { color: colors.textPrimary }]}>{METODOS_PAGO.cortesia}</Text>
        <Text style={[styles.cortesiaDetalle, { color: colors.textSecondary }]}>
          {cantidad(m.cortesia.cantidad, "activación", "activaciones")} · no cuenta como ingreso
        </Text>
      </View>
    </TarjetaGrafico>
  );
}

// Ingresos antiguos sin método de pago: valen el precio de lista y no se sabe si se cobraron.
// Bloque aparte, con borde punteado y su propia etiqueta: nunca se suma al total real.
function SinClasificarBloque({ s }: { s: SinClasificar }) {
  const { colors } = useAppTheme();
  const detalle = `${cantidad(s.activaciones, "activación", "activaciones")} · ${cantidad(s.cargos, "cargo", "cargos")}`;
  return (
    <View
      style={[styles.sinClasificar, { borderColor: colors.cardBorder, backgroundColor: colors.cardBg }]}
    >
      <View style={styles.cabeceraFila}>
        <Text accessibilityRole="header" style={[styles.sinClasificarTitulo, { color: colors.textPrimary }]}>
          Sin clasificar (estimado)
        </Text>
        <Insignia texto="NO SUMA AL TOTAL" color={COLORES.neutro} suave />
      </View>
      <View accessible accessibilityLabel={`Sin clasificar: ${formatearPesos(s.total)}, ${detalle}. No suma al total real.`}>
        <Text style={[styles.mejorValor, { color: colors.textPrimary }]}>{formatearPesos(s.total)}</Text>
        <Text style={[styles.mejorDetalle, { color: colors.textSecondary }]}>{detalle}</Text>
      </View>
      {s.nota ? <Text style={[styles.nota, { color: colors.textSecondary }]}>{s.nota}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  cortesia: { borderTopWidth: 1, marginTop: 12, paddingTop: 12, flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: 12, rowGap: 2 },
  cortesiaNombre: { fontSize: 14, fontWeight: "600" },
  cortesiaDetalle: { fontSize: 13 },
  sinClasificar: { flexBasis: "100%", borderWidth: 1, borderStyle: "dashed", borderRadius: 12, padding: 20, gap: 6 },
  sinClasificarTitulo: { fontSize: 16, fontWeight: "bold" },
  rejilla: { flexDirection: "row", flexWrap: "wrap", gap: 16, marginTop: 16 },
  cabecera: { flexBasis: "100%", marginTop: 8 },
  cabeceraFila: { flexDirection: "row", alignItems: "center", gap: 12 },
  titulo: { fontSize: 20, fontWeight: "bold" },
  nota: { fontSize: 13, lineHeight: 19, marginTop: 6, maxWidth: 900 },
  ancho: { flexBasis: "100%" },
  mejor: { borderTopWidth: 1, marginTop: 12, paddingTop: 12 },
  mejorTitulo: { fontSize: 13, fontWeight: "600" },
  mejorValor: { fontSize: 28, fontWeight: "bold", marginTop: 2, fontVariant: ["tabular-nums"] },
  mejorDetalle: { fontSize: 13, marginTop: 2 },
  pie: { fontSize: 13, marginTop: 4 },
  anios: { flexDirection: "row", flexWrap: "wrap", gap: 32 },
  anio: { minWidth: 200 },
});
