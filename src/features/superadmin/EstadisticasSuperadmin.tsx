import { StyleSheet, Text, View } from "react-native";
import { useAppTheme } from "@/theme/ThemeProvider";
import { EstadisticasPlataforma, EstadoNegocio } from "./api";
import EstadoCarga from "./components/EstadoCarga";
import { formatearDiaMes, formatearMes, formatearNumero } from "./formato";
import GraficoBarras, { BarraDato } from "./graficos/GraficoBarras";
import { useColoresGrafico } from "./graficos/colores";
import GraficoColumnas from "./graficos/GraficoColumnas";
import GraficoLinea from "./graficos/GraficoLinea";
import TarjetaGrafico from "./graficos/TarjetaGrafico";
import { Carga } from "./useCargar";

const ETIQUETA_ESTADO: Record<EstadoNegocio, string> = {
  prueba: "En prueba",
  activo: "Activos",
  vencido: "Vencidos",
  suspendido: "Suspendidos",
};

type Props = { carga: Carga<EstadisticasPlataforma> };

// Gráficos del Inicio: todo sale de GET /superadmin/estadisticas (solo conteos y totales).
// Los negocios que vencen en 7 días están arriba, en "Requiere atención".
export default function EstadisticasSuperadmin({ carga }: Props) {
  const { datos, cargando, error, recargar } = carga;
  return (
    <EstadoCarga cargando={cargando} error={error} hayDatos={datos !== null} onReintentar={recargar}>
      {datos ? <Graficos e={datos} /> : null}
    </EstadoCarga>
  );
}

function Graficos({ e }: { e: EstadisticasPlataforma }) {
  const { colors } = useAppTheme();
  const { paleta } = useColoresGrafico();

  // Aquí el color SÍ significa algo: es el del estado (el mismo punto de las insignias);
  // además cada barra lleva su nombre escrito
  const colorEstado: Record<EstadoNegocio, string> = {
    prueba: colors.infoTexto,
    activo: colors.exitoTexto,
    vencido: colors.peligroTexto,
    suspendido: colors.apagadoTexto,
  };

  const nuevosPorMes = e.negociosNuevosPorMes.map((p) => ({ etiqueta: formatearMes(p.mes), valor: p.total }));
  const citasPorDia = e.citasPorDia.map((p) => ({ etiqueta: formatearDiaMes(p.dia), valor: p.total }));
  const porEstado: BarraDato[] = e.negociosPorEstado.map((f) => ({
    etiqueta: ETIQUETA_ESTADO[f.estado],
    valor: f.total,
    color: colorEstado[f.estado],
  }));
  const departamentos: BarraDato[] = e.topDepartamentos.map((f) => ({ etiqueta: f.departamento, valor: f.total }));

  const total = (serie: { valor: number }[]) => serie.reduce((suma, p) => suma + p.valor, 0);
  const conversion = e.conversionPruebaAPlan;

  return (
    <View style={styles.rejilla}>
      <TarjetaGrafico titulo="Negocios nuevos por mes" subtitulo="Últimos 12 meses, por fecha de registro">
        <GraficoColumnas
          formato="conteo"
          datos={nuevosPorMes}
          descripcion={`Negocios nuevos por mes en los últimos 12 meses: ${formatearNumero(total(nuevosPorMes))} en total`}
        />
      </TarjetaGrafico>

      <TarjetaGrafico titulo="Negocios por estado">
        <GraficoBarras datos={porEstado} descripcion="Negocios por estado" vacio="Aún no hay negocios." />
      </TarjetaGrafico>

      <TarjetaGrafico titulo="Top 5 departamentos" subtitulo="Donde hay más negocios">
        <GraficoBarras
          datos={departamentos}
          descripcion="Top 5 departamentos con más negocios"
          vacio="Aún ningún negocio ha registrado su ubicación."
        />
      </TarjetaGrafico>

      <TarjetaGrafico
        titulo="Conversión de prueba a plan"
        subtitulo="De los negocios que ya pagaron o cuya prueba terminó"
      >
        {conversion.tasaPorcentaje === null ? (
          <Text style={[styles.nota, { color: colors.textSecondary }]}>
            Todavía no hay pruebas terminadas para calcularla.
          </Text>
        ) : (
          <View accessible accessibilityLabel={`${conversion.tasaPorcentaje} por ciento. ${conversion.convertidos} de ${conversion.pruebasTerminadas} negocios pasaron a un plan.`}>
            <Text style={[styles.grande, { color: colors.textPrimary }]}>
              {formatearNumero(conversion.tasaPorcentaje)}%
            </Text>
            <Text style={[styles.nota, { color: colors.textSecondary }]}>
              {formatearNumero(conversion.convertidos)} de {formatearNumero(conversion.pruebasTerminadas)} negocios
              pasaron a un plan
            </Text>
          </View>
        )}
      </TarjetaGrafico>

      <TarjetaGrafico ancha titulo="Citas por día" subtitulo="Últimos 30 días, sin contar las canceladas">
        <GraficoLinea
          alto={160}
          color={paleta[0]}
          puntos={citasPorDia}
          descripcion={`Citas por día en los últimos 30 días: ${formatearNumero(total(citasPorDia))} en total`}
        />
      </TarjetaGrafico>
    </View>
  );
}

const styles = StyleSheet.create({
  rejilla: { flexDirection: "row", flexWrap: "wrap", gap: 16, marginTop: 16 },
  grande: { fontSize: 32, fontWeight: "bold", fontVariant: ["tabular-nums"] },
  nota: { fontSize: 14, marginTop: 4 },
});
