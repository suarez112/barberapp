import { useState } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Boton from "@/components/ui/Boton";
import CampoTexto from "@/components/ui/CampoTexto";
import Desplegable from "@/components/ui/Desplegable";
import Tocable from "@/components/ui/Tocable";
import { esEstado } from "@/services/api/errores";
import { ApiError } from "@/services/api/http";
import { useAppTheme } from "@/theme/ThemeProvider";
import { EstadoPago, listarPagos, PagoAdmin, resincronizarPago, ResultadoResincronizar } from "./api";
import Encabezado from "./components/Encabezado";
import EstadoCarga from "./components/EstadoCarga";
import InsigniaEstado from "./components/InsigniaEstado";
import ModalAccion from "./components/ModalAccion";
import Paginacion from "./components/Paginacion";
import Tabla, { Columna } from "./components/Tabla";
import { ESTADOS_PAGO, formatearFecha, formatearNumero, formatearPesos, TonoEstado } from "./formato";
import { useSuperadmin } from "./SuperadminContext";
import { useCargar } from "./useCargar";

const POR_PAGINA = 25;
// Desde este ancho de ventana, tabla; por debajo, tarjetas
const ANCHO_TABLA = 980;
const FORMATO_MES = /^\d{4}-(0[1-9]|1[0-2])$/;

type Filtro = EstadoPago | "todos";

const FILTROS: { valor: Filtro; etiqueta: string }[] = [
  { valor: "todos", etiqueta: "Todos" },
  { valor: "pendiente", etiqueta: "Pendiente" },
  { valor: "aprobada", etiqueta: "Aprobada" },
  { valor: "rechazada", etiqueta: "Rechazada" },
  { valor: "anulada", etiqueta: "Anulada" },
];

// Color del mensaje de la re-sincronización según su resultado
const TONO_RESULTADO: Record<ResultadoResincronizar, TonoEstado> = {
  activada: "exito",
  ya_aprobada: "info",
  pendiente: "info",
  sin_registro: "info",
  rechazada: "aviso",
  anulada: "aviso",
};

// Errores de la re-sincronización que trae su propio mensaje del backend (se muestran tal cual)
const ESTADOS_CON_MENSAJE = [404, 409, 502, 503];

const PERIODOS: Record<string, string> = { mensual: "Mensual", anual: "Anual" };

const puedeResincronizar = (p: PagoAdmin) => p.estado !== "aprobada";

// Pagos: órdenes de la pasarela, de la más reciente a la más antigua. Las que no están aprobadas
// se pueden re-sincronizar (consultar a Wompi y, si está aprobada, activar el plan).
export default function PagosSuperadmin() {
  const { colors } = useAppTheme();
  const { width } = useWindowDimensions();
  const { token, avisarError } = useSuperadmin();
  const [estado, setEstado] = useState<Filtro>("todos");
  const [textoMes, setTextoMes] = useState("");
  const [pagina, setPagina] = useState(1);
  // Pago que se va a re-sincronizar (abre la ventana de confirmación)
  const [elegido, setElegido] = useState<PagoAdmin | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [errorModal, setErrorModal] = useState<string | null>(null);
  // Último resultado, con su color, encima de la lista
  const [resultado, setResultado] = useState<{ mensaje: string; tono: TonoEstado } | null>(null);
  // Filas ya re-sincronizadas: se muestran con lo que devolvió el backend sin recargar toda la lista
  const [actualizados, setActualizados] = useState<Record<string, PagoAdmin>>({});

  const mesLimpio = textoMes.trim();
  const mesValido = mesLimpio === "" || FORMATO_MES.test(mesLimpio);
  // Un mes a medio escribir no filtra: se sigue con el último válido (o sin mes)
  const mes = mesValido ? mesLimpio : "";

  const { datos, cargando, error, recargar } = useCargar(
    (t, signal) => listarPagos(t, { estado: estado === "todos" ? "" : estado, mes, pagina, limite: POR_PAGINA }, signal),
    `${estado}|${mes}|${pagina}`,
  );
  const filas = (datos?.datos ?? []).map((p) => actualizados[p.referencia] ?? p);

  const abrir = (p: PagoAdmin) => {
    setErrorModal(null);
    setElegido(p);
  };

  const resincronizar = async () => {
    if (!elegido) return;
    setEnviando(true);
    setErrorModal(null);
    try {
      const r = await resincronizarPago(token, elegido.referencia);
      setActualizados((previo) => ({ ...previo, [r.pago.referencia]: r.pago }));
      setResultado({ mensaje: r.mensaje, tono: TONO_RESULTADO[r.resultado] ?? "info" });
      setElegido(null);
    } catch (e) {
      // 404, 409, 502 y 503 traen un mensaje claro del backend: se lee dentro de la ventana
      if (e instanceof ApiError && ESTADOS_CON_MENSAJE.some((s) => esEstado(e, s)) && e.message) {
        setErrorModal(e.message);
      } else {
        setElegido(null);
        avisarError("Re-sincronizar pago", e, "No se pudo re-sincronizar");
      }
    } finally {
      setEnviando(false);
    }
  };

  const texto = (valor: string, secundario = false) => (
    <Text style={[styles.texto, { color: secundario ? colors.textSecondary : colors.textPrimary }]}>{valor}</Text>
  );

  const columnas: Columna<PagoAdmin>[] = [
    { clave: "fecha", titulo: "Fecha", ancho: 1.8, minimo: 160, render: (p) => texto(formatearFecha(p.creadaEn, true)) },
    {
      clave: "negocio",
      titulo: "Negocio",
      ancho: 3,
      render: (p) => (
        <View>
          <Text numberOfLines={1} style={[styles.principal, { color: colors.textPrimary }]}>
            {p.negocio.nombre}
          </Text>
          <Text numberOfLines={1} style={[styles.secundario, { color: colors.textSecondary }]}>
            {p.negocio.codigoAcceso}
          </Text>
        </View>
      ),
    },
    { clave: "periodo", titulo: "Periodo", ancho: 1.2, render: (p) => texto(PERIODOS[p.periodo] ?? p.periodo) },
    { clave: "monto", titulo: "Monto", ancho: 1.4, numerica: true, render: (p) => texto(formatearPesos(p.monto)) },
    {
      clave: "estado",
      titulo: "Estado",
      ancho: 1.4,
      render: (p) => (
        <View style={styles.insignia}>
          <InsigniaEstado {...(ESTADOS_PAGO[p.estado] ?? { texto: p.estado, tono: "apagado" })} />
        </View>
      ),
    },
    {
      clave: "referencia",
      titulo: "Referencia",
      ancho: 2.6,
      minimo: 210,
      render: (p) => (
        <View style={styles.referencia}>
          <Text numberOfLines={1} style={[styles.codigo, { color: colors.textSecondary }]}>
            {p.referencia}
          </Text>
          {puedeResincronizar(p) ? (
            // Solo con el mouse: con el teclado se usa Enter sobre la fila (la tabla es una sola parada de Tab)
            <Tocable
              accessibilityRole="button"
              accessibilityLabel={`Re-sincronizar el pago ${p.referencia}`}
              accessibilityHint="Abre una ventana para consultar el pago en Wompi"
              focusable={false}
              onPress={() => abrir(p)}
              style={[styles.botonFila, { borderColor: colors.secundarioBorde, backgroundColor: colors.secundarioBg }]}
            >
              <Text style={[styles.textoBotonFila, { color: colors.secundarioTexto }]}>Re-sincronizar</Text>
            </Tocable>
          ) : null}
        </View>
      ),
    },
  ];

  const etiqueta = (p: PagoAdmin) =>
    `${formatearFecha(p.creadaEn, true)}, ${p.negocio.nombre}, ${formatearPesos(p.monto)}, ${(ESTADOS_PAGO[p.estado]?.texto ?? p.estado).toLowerCase()}`;

  const tarjeta = (p: PagoAdmin) => (
    <View key={p.referencia} style={[styles.tarjeta, { backgroundColor: colors.cardBg, borderColor: colors.cardBorder }]}>
      <View style={styles.tarjetaCabecera}>
        <View style={styles.tarjetaNombre}>
          <Text style={[styles.principal, { color: colors.textPrimary }]}>{p.negocio.nombre}</Text>
          <Text style={[styles.secundario, { color: colors.textSecondary }]}>{p.negocio.codigoAcceso}</Text>
        </View>
        <InsigniaEstado {...(ESTADOS_PAGO[p.estado] ?? { texto: p.estado, tono: "apagado" })} />
      </View>
      {(
        [
          ["Fecha", formatearFecha(p.creadaEn, true)],
          ["Periodo", PERIODOS[p.periodo] ?? p.periodo],
          ["Monto", formatearPesos(p.monto)],
          ["Referencia", p.referencia],
        ] as const
      ).map(([nombre, valor]) => (
        <View key={nombre} style={styles.dato}>
          <Text style={[styles.datoNombre, { color: colors.textSecondary }]}>{nombre}</Text>
          <Text style={[styles.datoValor, { color: colors.textPrimary }]}>{valor}</Text>
        </View>
      ))}
      {puedeResincronizar(p) ? (
        <Boton
          titulo="RE-SINCRONIZAR"
          etiqueta={`Re-sincronizar el pago de ${p.negocio.nombre}`}
          ayuda="Abre una ventana para consultar el pago en Wompi"
          variante="secundario"
          onPress={() => abrir(p)}
          style={styles.botonTarjeta}
        />
      ) : null}
    </View>
  );

  const colorTono: Record<TonoEstado, string> = {
    info: colors.infoTexto,
    exito: colors.exitoTexto,
    aviso: colors.avisoTexto,
    peligro: colors.peligroTexto,
    apagado: colors.apagadoTexto,
    cancelado: colors.canceladoTexto,
  };

  return (
    <View>
      <Encabezado
        titulo="Pagos"
        subtitulo="Órdenes de pago de la pasarela, de la más reciente a la más antigua. Las que no están aprobadas se pueden re-sincronizar."
      />
      <View style={styles.filtros}>
        <Desplegable
          etiqueta="Estado"
          ayuda="Muestra solo los pagos con ese estado"
          placeholder="Todos"
          opciones={FILTROS}
          valor={estado}
          onCambiar={(v) => {
            setEstado(v);
            setPagina(1);
          }}
          style={styles.filtro}
        />
        <CampoTexto
          etiqueta="Mes"
          ayuda="Año y mes con el formato AAAA-MM, por ejemplo 2026-11. Vacío muestra todos los meses"
          placeholder="ej: 2026-11"
          value={textoMes}
          onChangeText={(t) => {
            setTextoMes(t.replace(/[^\d-]/g, "").slice(0, 7));
            setPagina(1);
          }}
          error={mesValido ? null : "Escribe el mes como AAAA-MM, por ejemplo 2026-11."}
          keyboardType="numbers-and-punctuation"
          autoCapitalize="none"
          style={styles.filtro}
        />
      </View>

      {resultado ? (
        <View
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={[styles.resultado, { borderColor: colorTono[resultado.tono], backgroundColor: colors.cardBg }]}
        >
          <View style={[styles.punto, { backgroundColor: colorTono[resultado.tono] }]} />
          <Text style={[styles.textoResultado, { color: colors.textPrimary }]}>{resultado.mensaje}</Text>
          <Tocable
            accessibilityRole="button"
            accessibilityLabel="Cerrar aviso"
            accessibilityHint="Quita el mensaje del resultado"
            onPress={() => setResultado(null)}
            style={styles.cerrarAviso}
          >
            <Text style={[styles.textoCerrar, { color: colors.textSecondary }]}>✕</Text>
          </Tocable>
        </View>
      ) : null}

      <View style={styles.lista}>
        <EstadoCarga cargando={cargando} error={error} hayDatos={datos !== null} onReintentar={recargar}>
          {datos ? (
            <>
              <Text style={[styles.total, { color: colors.textSecondary }]}>
                {formatearNumero(datos.total)} {datos.total === 1 ? "pago" : "pagos"}
              </Text>
              {width >= ANCHO_TABLA ? (
                <Tabla
                  titulo="Pagos"
                  columnas={columnas}
                  filas={filas}
                  clave={(p) => p.referencia}
                  etiquetaFila={etiqueta}
                  onFila={abrir}
                  puedeAbrir={puedeResincronizar}
                  ayudaFila="Enter abre la ventana para re-sincronizar el pago"
                  vacio="Todavía no hay pagos."
                />
              ) : filas.length === 0 ? (
                <Text style={[styles.vacio, { color: colors.textSecondary }]}>Todavía no hay pagos.</Text>
              ) : (
                <View style={styles.tarjetas}>{filas.map(tarjeta)}</View>
              )}
              <Paginacion total={datos.total} pagina={datos.pagina} limite={datos.limite} onCambiar={setPagina} />
            </>
          ) : null}
        </EstadoCarga>
      </View>

      {elegido ? (
        <ModalAccion
          titulo="Re-sincronizar pago"
          descripcion="Se consultará a Wompi el estado de este pago. Si está aprobado, se activará el plan del negocio. Si ya estaba activado, no se duplica nada."
          textoConfirmar="RE-SINCRONIZAR"
          ayudaConfirmar="Consulta el pago en Wompi y muestra el resultado"
          enviando={enviando}
          error={errorModal}
          onConfirmar={resincronizar}
          onCerrar={() => setElegido(null)}
        >
          <View style={[styles.resumen, { backgroundColor: colors.inputBg, borderColor: colors.cardBorder }]}>
            {(
              [
                ["Negocio", elegido.negocio.nombre],
                ["Monto", `${formatearPesos(elegido.monto)} · ${PERIODOS[elegido.periodo] ?? elegido.periodo}`],
                ["Estado", ESTADOS_PAGO[elegido.estado]?.texto ?? elegido.estado],
                ["Referencia", elegido.referencia],
              ] as const
            ).map(([nombre, valor]) => (
              <View key={nombre} style={styles.dato}>
                <Text style={[styles.datoNombre, { color: colors.textSecondary }]}>{nombre}</Text>
                <Text style={[styles.datoValor, { color: colors.textPrimary }]}>{valor}</Text>
              </View>
            ))}
          </View>
        </ModalAccion>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  filtros: { flexDirection: "row", flexWrap: "wrap", columnGap: 16 },
  filtro: { flexGrow: 1, flexBasis: 220, maxWidth: 320 },
  lista: { marginTop: 8 },
  total: { fontSize: 13, marginBottom: 8 },
  principal: { fontSize: 14, fontWeight: "bold" },
  secundario: { fontSize: 12, marginTop: 2 },
  texto: { fontSize: 14 },
  codigo: { fontSize: 13, flexShrink: 1, fontVariant: ["tabular-nums"] },
  insignia: { alignSelf: "flex-start" },
  referencia: { flexDirection: "row", alignItems: "center", gap: 8 },
  botonFila: { minHeight: 44, paddingHorizontal: 12, borderWidth: 1.5, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  textoBotonFila: { fontSize: 13, fontWeight: "bold" },
  tarjetas: { gap: 12 },
  tarjeta: { borderWidth: 1, borderRadius: 12, padding: 16, gap: 6 },
  tarjetaCabecera: { gap: 8, marginBottom: 4 },
  tarjetaNombre: { minWidth: 0 },
  dato: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  datoNombre: { fontSize: 14 },
  datoValor: { fontSize: 14, fontWeight: "600", flexShrink: 1, textAlign: "right", fontVariant: ["tabular-nums"] },
  botonTarjeta: { marginTop: 8 },
  vacio: { fontSize: 14, textAlign: "center", paddingVertical: 32 },
  resultado: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderRadius: 10, paddingLeft: 12, marginBottom: 12 },
  punto: { width: 10, height: 10, borderRadius: 5 },
  textoResultado: { flex: 1, fontSize: 14, lineHeight: 20, paddingVertical: 10 },
  cerrarAviso: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  textoCerrar: { fontSize: 16 },
  resumen: { borderWidth: 1, borderRadius: 10, padding: 12, gap: 6 },
});
