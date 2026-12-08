import { StyleSheet, View } from "react-native";
import { EstadoPqrs, listarPqrs, obtenerEstadisticas, obtenerIngresos, obtenerResumen, ResumenPlataforma } from "./api";
import Encabezado from "./components/Encabezado";
import EstadoCarga from "./components/EstadoCarga";
import FranjaCifras, { Cifra } from "./components/FranjaCifras";
import RequiereAtencion from "./components/RequiereAtencion";
import EstadisticasSuperadmin from "./EstadisticasSuperadmin";
import { formatearNumero } from "./formato";
import IngresosSuperadmin from "./IngresosSuperadmin";
import { useCargar } from "./useCargar";

// Color solo en las cifras que piden una acción, y solo si no son cero
const CIFRAS: { clave: string; icono: Cifra["icono"]; titulo: string; valor: (d: ResumenPlataforma) => number; tono?: Cifra["tono"] }[] = [
  { clave: "total", icono: "storefront-outline", titulo: "Total de negocios", valor: (d) => d.totalNegocios },
  { clave: "prueba", icono: "hourglass-outline", titulo: "En prueba", valor: (d) => d.enPrueba },
  { clave: "activos", icono: "checkmark-circle-outline", titulo: "Activos", valor: (d) => d.activos },
  { clave: "vencidos", icono: "alert-circle-outline", titulo: "Vencidos", valor: (d) => d.vencidos, tono: "peligro" },
  { clave: "porVencer", icono: "time-outline", titulo: "Por vencer en 7 días", valor: (d) => d.porVencerEn7Dias, tono: "aviso" },
  { clave: "suspendidos", icono: "pause-circle-outline", titulo: "Suspendidos", valor: (d) => d.suspendidos },
  // Cuenta eliminada por su administrador: no cuentan como vencidos ni por vencer
  { clave: "cancelados", icono: "close-circle-outline", titulo: "Cancelados", valor: (d) => d.cancelados ?? 0 },
  { clave: "nuevos", icono: "sparkles-outline", titulo: "Nuevos este mes", valor: (d) => d.nuevosEsteMes },
  { clave: "citas", icono: "calendar-outline", titulo: "Citas de hoy", valor: (d) => d.citasHoy },
];

type Props = {
  onVerNegocio: (id: string) => void;
  onVerPorVencer: () => void;
  onVerPqrs: (estado: EstadoPqrs) => void;
};

// Inicio: primero lo que requiere atención, después las cifras, los ingresos y los gráficos
export default function InicioSuperadmin({ onVerNegocio, onVerPorVencer, onVerPqrs }: Props) {
  const resumen = useCargar(obtenerResumen, "resumen");
  const estadisticas = useCargar(obtenerEstadisticas, "estadisticas");
  const ingresos = useCargar(obtenerIngresos, "ingresos");
  // Solo los totales: una fila por estado basta para saber cuántas hay
  const pqrs = useCargar(
    (token, signal) =>
      Promise.all([
        listarPqrs(token, { estado: "recibida", pagina: 1, limite: 1 }, signal),
        listarPqrs(token, { estado: "en_proceso", pagina: 1, limite: 1 }, signal),
      ]).then(([recibidas, enProceso]) => ({ recibidas: recibidas.total, enProceso: enProceso.total })),
    "pqrs-sin-resolver",
  );

  return (
    <View>
      <Encabezado titulo="Inicio" subtitulo="Resumen de todos los negocios de la plataforma" />
      <RequiereAtencion
        vencen={estadisticas.datos?.vencenEn7Dias ?? null}
        pqrs={pqrs.datos}
        cargos={ingresos.datos?.cargosProporcionalesDelMes ?? null}
        onVerNegocio={onVerNegocio}
        onVerPorVencer={onVerPorVencer}
        onVerPqrs={onVerPqrs}
      />
      <EstadoCarga
        cargando={resumen.cargando}
        error={resumen.error}
        hayDatos={resumen.datos !== null}
        onReintentar={resumen.recargar}
      >
        {resumen.datos ? (
          <FranjaCifras
            filasParejas
            cifras={CIFRAS.map((c) => {
              const valor = c.valor(resumen.datos!);
              return { clave: c.clave, icono: c.icono, titulo: c.titulo, valor: formatearNumero(valor), tono: valor > 0 ? c.tono : undefined };
            })}
          />
        ) : null}
      </EstadoCarga>
      <View style={styles.seccion}>
        <IngresosSuperadmin carga={ingresos} />
      </View>
      <EstadisticasSuperadmin carga={estadisticas} />
    </View>
  );
}

const styles = StyleSheet.create({
  seccion: { marginTop: 8 },
});
