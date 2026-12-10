import { Ionicons } from "@expo/vector-icons";
import { colorIconoPagina, estiloBotonPagina } from "@/components/ui/estiloBotonPagina";
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import SelectorDias from "@/components/ui/SelectorDias";
import { COLORES } from "@/theme/paleta";
import { useAppTheme } from "@/theme/ThemeProvider";
import { crearDia, sumarDias, textoRango } from "@/utils/fechas";
import { hoyEn } from "@/utils/zonaHoraria";
import { useNegocio } from "@/features/negocio/NegocioProvider";
import { formatearPesos } from "@/utils/formato";
import { Comparar, PeriodoResumen, ProfesionalResumen } from "./api";
import EstadisticasCartera from "./EstadisticasCartera";
import ExportarCartera from "./ExportarCartera";
import { listarAgenda } from "../agenda/api";
import { useAgenda } from "../agenda/AgendaProvider";
import { useFunciones } from "../planes/funcionesContexto";
import { useRefrescoPanel } from "../panel/RefrescoPanel";
import ProyeccionCartera from "./ProyeccionCartera";
import ReportesAvanzados from "./ReportesAvanzados";
import ReportesCartera from "./ReportesCartera";
import { periodoVisible } from "./periodoVisible";
import { RangoElegido, rangoLibre } from "./rangoLibre";
import { useFechaRegistro } from "./useFechaRegistro";
import { useReportesAvanzados } from "./useReportesAvanzados";
import { useReportesCartera } from "./useReportesCartera";
import { useResumenCartera } from "./useResumenCartera";
import IconoEnLinea from "@/components/ui/IconoEnLinea";

const PERIODOS: { valor: PeriodoResumen; texto: string }[] = [
  { valor: "hoy", texto: "Día" },
  { valor: "semana", texto: "Semana" },
  { valor: "mes", texto: "Mes" },
  { valor: "rango", texto: "Rango" },
];

// El backend acepta rangos de hasta 366 días (contando los dos extremos)
const MAX_DIAS_RANGO = 365;

const dinero = (n: number) => `$${formatearPesos(n)}`;

// Por defecto se compara con el período anterior
const COMPARAR_ANTERIOR: Comparar = { tipo: "anterior", desde: "", hasta: "" };

// Texto de las flechas según el período
const UNIDAD: Record<Exclude<PeriodoResumen, "rango">, { anterior: string; siguiente: string }> = {
  hoy: { anterior: "Día anterior", siguiente: "Día siguiente" },
  semana: { anterior: "Semana anterior", siguiente: "Semana siguiente" },
  mes: { anterior: "Mes anterior", siguiente: "Mes siguiente" },
};

// Tablero de la cartera del administrador: totales del período, citas por
// profesional (de mayor a menor) y el detalle del profesional que se toque.
export default function TableroCartera({ token }: { token: string }) {
  // Las fechas se cuentan en la zona del negocio
  const zona = useNegocio().empresa?.zonaHoraria;
  const { colors } = useAppTheme();
  const { setCitas } = useAgenda();
  const [periodo, setPeriodo] = useState<PeriodoResumen>("hoy");
  // Rango: null hasta que la persona elige fechas (entonces va del primer día del mes a hoy,
  // calculado con la zona del negocio en cada render, para no congelar el respaldo de Bogotá)
  const [rangoElegido, setRangoElegido] = useState<RangoElegido | null>(null);
  const [elegidoId, setElegidoId] = useState<string | null>(null);
  // Hoy, Semana y Mes: cuántos días, semanas o meses hacia atrás (0 = el actual)
  const [atras, setAtras] = useState(0);
  // Con qué se compara en "Comparado con" (se vuelve al período anterior al cambiar de período)
  const [comparar, setComparar] = useState<Comparar>(COMPARAR_ANTERIOR);
  const { cargada, incluida } = useFunciones();
  const puedeComparar = incluida("comparar_periodos");
  const registro = useFechaRegistro(token);
  const hoy = hoyEn(zona);
  const { desde, hasta } = rangoLibre(rangoElegido, hoy);

  // Rango libre: entre el registro del negocio y hoy (el backend no acepta más)
  const minimo = registro ?? undefined;
  const desdeRango = minimo && desde < minimo ? minimo : desde;
  const hastaRango = hasta < desdeRango ? desdeRango : hasta > hoy ? hoy : hasta;
  const maxHasta = sumarDias(desdeRango, MAX_DIAS_RANGO) < hoy ? sumarDias(desdeRango, MAX_DIAS_RANGO) : hoy;

  const visible = periodo === "rango" ? null : periodoVisible(periodo, atras, hoy, registro);
  const consulta = visible ?? { periodo: "rango" as const, desde: desdeRango, hasta: hastaRango };
  const { resumen, error, cargando, refrescar } = useResumenCartera(
    token,
    consulta.periodo,
    consulta.desde,
    consulta.hasta,
    // Sin la función en el plan, el backend rechazaría el pedido: se pide el resumen sin comparar
    puedeComparar ? comparar : null,
    cargada,
  );

  // Ocupación, servicios rentables y demanda: no tienen sentido en un solo día
  const reportes = useReportesCartera(token, consulta.periodo, consulta.desde, consulta.hasta, periodo !== "hoy");

  // Mejores clientes, retención y tendencia: solo se piden si el plan los incluye
  const avanzados = useReportesAvanzados(
    token,
    consulta.periodo,
    consulta.desde,
    consulta.hasta,
    periodo !== "hoy" && incluida("reportes_avanzados"),
  );

  // También la agenda: la proyección se calcula con las citas pendientes
  useRefrescoPanel(() =>
    Promise.all([
      refrescar(),
      periodo !== "hoy" ? reportes.refrescar() : Promise.resolve(),
      periodo !== "hoy" && incluida("reportes_avanzados") ? avanzados.refrescar() : Promise.resolve(),
      listarAgenda(token).then(setCitas),
    ]),
  );

  const cambiarPeriodo = (p: PeriodoResumen) => {
    setPeriodo(p);
    setAtras(0); // al cambiar de período se vuelve al actual
    setComparar(COMPARAR_ANTERIOR);
  };

  const cambiarDesde = (fecha: string) => {
    // "hasta" nunca queda antes de "desde" ni a más de un año
    const hastaNuevo = hasta < fecha || hasta > sumarDias(fecha, MAX_DIAS_RANGO) ? fecha : hasta;
    setRangoElegido({ desde: fecha, hasta: hastaNuevo });
  };

  // Barras: de más a menos citas; a igual número, el que más vendió
  const profesionales = [...(resumen?.porProfesional ?? [])].sort(
    (a, b) => b.citas - a.citas || b.ventas - a.ventas,
  );
  const maxCitas = Math.max(1, ...profesionales.map((p) => p.citas));
  const elegido = profesionales.find((p) => p.barberoId === elegidoId) ?? null;

  const tarjeta = (valor: string, texto: string, destacada = false) => (
    <View
      style={[
        s.tarjeta,
        {
          backgroundColor: colors.cardBg,
          borderColor: destacada ? colors.primary : colors.cardBorder,
        },
      ]}
    >
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[s.numero, { color: destacada ? colors.primaryText : colors.textPrimary }]}
      >
        {valor}
      </Text>
      <Text style={[s.textoTarjeta, { color: destacada ? colors.primaryText : colors.textSecondary }]}>
        {texto}
      </Text>
    </View>
  );

  const barra = (p: ProfesionalResumen) => {
    const activa = p.barberoId === elegidoId;
    return (
      <Pressable
        key={p.barberoId}
        accessibilityRole="button"
        accessibilityState={{ selected: activa }}
        accessibilityLabel={`${p.nombre}: ${p.citas} citas`}
        accessibilityHint={activa ? "Oculta el detalle" : "Muestra ventas y ganancia de este profesional"}
        onPress={() => setElegidoId(activa ? null : p.barberoId)}
        style={({ pressed }) => [s.filaBarra, pressed && s.presionado]}
      >
        <Text
          numberOfLines={1}
          style={[s.nombreBarra, { color: activa ? colors.primaryText : colors.textPrimary }]}
        >
          {p.nombre}
          {p.activo ? "" : " (retirado)"}
        </Text>
        <View style={[s.pista, { backgroundColor: colors.cardBg, borderColor: colors.cardBorder }]}>
          <View
            style={[
              s.relleno,
              {
                width: `${(p.citas / maxCitas) * 100}%`,
                backgroundColor: activa ? COLORES.barraDestacada : COLORES.barra,
                opacity: elegidoId && !activa ? 0.6 : 1,
              },
            ]}
          />
        </View>
        <Text style={[s.valorBarra, { color: colors.textPrimary }]}>{p.citas}</Text>
      </Pressable>
    );
  };

  const detalle = (p: ProfesionalResumen) => (
    <View style={[s.detalle, { backgroundColor: colors.cardBg, borderColor: colors.primary }]}>
      <View style={s.cabeceraDetalle}>
        <Text style={[s.tituloDetalle, { color: colors.textPrimary }]}>{p.nombre}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar detalle"
          accessibilityHint={`Oculta el detalle de ${p.nombre}`}
          onPress={() => setElegidoId(null)}
          style={s.botonCerrar}
        >
          <Text style={[s.cerrar, { color: colors.primaryText }]}>Cerrar</Text>
        </Pressable>
      </View>
      {(
        [
          ["Citas completadas", String(p.citas)],
          ["Ventas", dinero(p.ventas)],
          // Sin comisiones en el plan no hay reparto: el backend no manda la ganancia
          ...(p.ganancia === undefined
            ? []
            : ([
                ["Ganancia del profesional", dinero(p.ganancia)],
                ["Para el negocio", dinero(p.ventas - p.ganancia)],
              ] as const)),
        ] as const
      ).map(([etiqueta, valor]) => (
        <View key={etiqueta} style={s.filaDetalle}>
          <Text style={[s.etiquetaDetalle, { color: colors.textSecondary }]}>{etiqueta}</Text>
          <Text style={[s.valorDetalle, { color: colors.textPrimary }]}>{valor}</Text>
        </View>
      ))}
    </View>
  );

  return (
    <View>
      <Text style={[s.titulo, { color: colors.primaryText }]}>
        <IconoEnLinea nombre="wallet-outline" color={colors.primaryText} /> CARTERA DEL NEGOCIO
      </Text>

      <View style={[s.segmento, { backgroundColor: colors.cardBg, borderColor: colors.cardBorder }]}>
        {PERIODOS.map((op) => (
          <Pressable
            key={op.valor}
            accessibilityRole="button"
            accessibilityState={{ selected: periodo === op.valor }}
            accessibilityLabel={op.texto}
            accessibilityHint="Cambia el periodo del tablero"
            style={[s.btnSegmento, periodo === op.valor && { backgroundColor: colors.primary }]}
            onPress={() => cambiarPeriodo(op.valor)}
          >
            <Text
              style={[s.textoSegmento, { color: periodo === op.valor ? colors.onPrimary : colors.textSecondary }]}
            >
              {op.texto}
            </Text>
          </Pressable>
        ))}
      </View>

      {periodo === "rango" ? (
        <View>
          <Text style={[s.etiquetaRango, { color: colors.textSecondary }]}>Desde</Text>
          <SelectorDias
            seleccionado={crearDia(desdeRango)}
            onSeleccionar={(d) => cambiarDesde(d.fechaFull)}
            desde={minimo}
            hasta={hoy}
          />
          <Text style={[s.etiquetaRango, { color: colors.textSecondary }]}>Hasta</Text>
          <SelectorDias
            // Al cambiar "desde" el selector vuelve a abrir en el mes de "hasta"
            key={desdeRango}
            seleccionado={crearDia(hastaRango)}
            onSeleccionar={(d) => setRangoElegido({ desde, hasta: d.fechaFull })}
            desde={desdeRango}
            hasta={maxHasta}
          />
        </View>
      ) : null}

      {visible && periodo !== "rango" ? (
        // Flechas: atrás hasta el registro del negocio, adelante hasta el período actual
        <View style={[s.navegador, { backgroundColor: colors.cardBg, borderColor: colors.cardBorder }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={UNIDAD[periodo].anterior}
            accessibilityHint={
              visible.hayAnterior ? "Muestra el período anterior" : "No hay datos antes del registro del negocio"
            }
            accessibilityState={{ disabled: !visible.hayAnterior }}
            disabled={!visible.hayAnterior}
            onPress={() => setAtras((n) => n + 1)}
            style={[s.flecha, estiloBotonPagina(colors, visible.hayAnterior)]}
          >
            <Ionicons name="chevron-back" size={24} color={colorIconoPagina(colors, visible.hayAnterior)} />
          </Pressable>
          <Text
            accessibilityLiveRegion="polite"
            style={[s.textoNavegador, { color: colors.textPrimary }]}
          >
            {textoRango(visible.desde, visible.hasta)}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={UNIDAD[periodo].siguiente}
            accessibilityHint={visible.haySiguiente ? "Muestra el período siguiente" : "Ya estás en el período actual"}
            accessibilityState={{ disabled: !visible.haySiguiente }}
            disabled={!visible.haySiguiente}
            onPress={() => setAtras((n) => Math.max(0, n - 1))}
            style={[s.flecha, estiloBotonPagina(colors, visible.haySiguiente)]}
          >
            <Ionicons name="chevron-forward" size={24} color={colorIconoPagina(colors, visible.haySiguiente)} />
          </Pressable>
        </View>
      ) : (
        <Text style={[s.fechas, { color: colors.textSecondary }]}>
          {textoRango(consulta.desde, consulta.hasta)}
        </Text>
      )}

      {error ? <Text style={[s.error, { color: colors.peligroTexto }]}>{error}</Text> : null}
      {!resumen && !error ? <ActivityIndicator color={colors.primaryText} style={s.cargando} /> : null}

      {resumen ? (
        <>
          <View style={s.filaTarjetas}>
            {tarjeta(dinero(resumen.totalVentas), "Ventas totales")}
            {tarjeta(dinero(resumen.gananciaNegocio), "Ganancia del negocio", true)}
            {tarjeta(String(resumen.citasCompletadas), "Citas completadas")}
          </View>

          {periodo !== "rango" ? <ProyeccionCartera periodo={periodo} /> : null}

          <Text style={[s.titulo, s.tituloSeparado, { color: colors.primaryText }]}>
            CITAS POR PROFESIONAL
          </Text>
          {profesionales.length === 0 ? (
            <Text style={[s.vacio, { color: colors.textSecondary }]}>
              No hay citas completadas en este período.
            </Text>
          ) : (
            <>
              <Text style={[s.ayuda, { color: colors.textSecondary }]}>
                Toca un profesional para ver su detalle.
              </Text>
              {profesionales.map(barra)}
              {elegido ? detalle(elegido) : null}
            </>
          )}

          <EstadisticasCartera
            resumen={resumen}
            esDia={periodo === "hoy"}
            comparar={comparar}
            onCambiarComparar={setComparar}
            actualizando={cargando}
            hoy={hoy}
          />

          {periodo !== "hoy" ? (
            <ReportesCartera
              reportes={reportes.reportes}
              error={reportes.error}
              cargando={reportes.cargando}
              onReintentar={reportes.refrescar}
            />
          ) : null}

          {periodo !== "hoy" ? (
            <ReportesAvanzados
              reportes={avanzados.reportes}
              error={avanzados.error}
              cargando={avanzados.cargando}
              onReintentar={avanzados.refrescar}
            />
          ) : null}

          <ExportarCartera token={token} periodo={consulta.periodo} desde={consulta.desde} hasta={consulta.hasta} />
        </>
      ) : null}

      <Text style={[s.nota, { color: colors.textSecondary }]}>
        La ganancia de cada cita usa el porcentaje que tenía el profesional cuando se completó.
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  titulo: { fontSize: 12, fontWeight: "bold", letterSpacing: 1, marginTop: 15, marginBottom: 10 },
  tituloSeparado: { marginTop: 22 },
  segmento: { flexDirection: "row", borderRadius: 8, borderWidth: 1, padding: 4, marginBottom: 12 },
  btnSegmento: { flex: 1, minHeight: 44, borderRadius: 6, alignItems: "center", justifyContent: "center" },
  botonCerrar: { minHeight: 44, minWidth: 44, alignItems: "center", justifyContent: "center" },
  textoSegmento: { fontSize: 12, fontWeight: "bold" },
  etiquetaRango: { fontSize: 12, fontWeight: "bold", marginTop: 6 },
  fechas: { fontSize: 13, textAlign: "center", marginBottom: 10 },
  navegador: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 4,
    paddingHorizontal: 4,
    marginBottom: 12,
  },
  flecha: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  textoNavegador: { flex: 1, fontSize: 14, fontWeight: "bold", textAlign: "center" },
  cargando: { marginVertical: 20 },
  error: { fontSize: 13, marginVertical: 10 },
  filaTarjetas: { flexDirection: "row", gap: 8 },
  tarjeta: { flex: 1, paddingVertical: 14, paddingHorizontal: 8, borderRadius: 8, borderWidth: 1, alignItems: "center" },
  numero: { fontSize: 17, fontWeight: "bold" },
  textoTarjeta: { fontSize: 12, marginTop: 4, textAlign: "center" },
  ayuda: { fontSize: 12, marginBottom: 8 },
  vacio: { fontSize: 13, marginVertical: 6 },
  filaBarra: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 },
  presionado: { opacity: 0.6 },
  nombreBarra: { width: 96, fontSize: 13, fontWeight: "600" },
  pista: { flex: 1, height: 18, borderRadius: 5, borderWidth: 1, overflow: "hidden" },
  relleno: { height: "100%", borderRadius: 4 },
  valorBarra: { width: 28, fontSize: 13, fontWeight: "bold", textAlign: "right" },
  detalle: { borderWidth: 1, borderRadius: 10, padding: 14, marginTop: 10 },
  cabeceraDetalle: { flexDirection: "row", justifyContent: "space-between", marginBottom: 6 },
  tituloDetalle: { fontSize: 15, fontWeight: "bold" },
  cerrar: { fontSize: 13, fontWeight: "bold", textDecorationLine: "underline" },
  filaDetalle: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 },
  etiquetaDetalle: { fontSize: 13 },
  valorDetalle: { fontSize: 13, fontWeight: "bold" },
  nota: { fontSize: 12, marginTop: 12 },
});
