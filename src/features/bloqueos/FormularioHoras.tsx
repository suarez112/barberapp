import BotonesFormulario from "@/components/ui/BotonesFormulario";
import Desplegable from "@/components/ui/Desplegable";
import Tocable from "@/components/ui/Tocable";
import VentanaFormulario from "@/components/ui/VentanaFormulario";
import { minutosAHora } from "@/utils/disponibilidad";
import { useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, Switch, Text, View } from "react-native";
import { useAppTheme } from "@/theme/ThemeProvider";
import { COLORES } from "@/theme/paleta";
import {
  alternarDia,
  Atajo,
  clavesDeAtajo,
  DiaElegible,
  ErroresHoras,
  OPCIONES_APAGADAS,
  OpcionesBloqueo,
  rangoComun,
  ResultadoDia,
  resumirResultados,
  validarHoras,
} from "./variosDias";

// Las horas van de 5 en 5 minutos, contadas desde el inicio de las horas en común de los días elegidos
const PASO = 5;

// Un día que se puede elegir (solo días abiertos): una fecha ("Solo ese día") o un día de la semana
// ("Cada semana"). etiqueta: el nombre completo (resumen y lector de pantalla); corta: la del botón
export type DiaHoras = DiaElegible & { etiqueta: string; corta: string };

type Props = {
  visible: boolean;
  // "Solo ese día" o "Cada semana": lo que está elegido en la pantalla
  descripcion: string;
  dias: DiaHoras[];
  onCerrar: () => void;
  // Bloquea los días uno tras otro y dice cómo le fue a cada uno
  onGuardar: (
    claves: string[],
    desde: number,
    hasta: number,
    opciones: OpcionesBloqueo,
  ) => Promise<ResultadoDia[]>;
};

// Las horas de los ejemplos son ilustrativas: no se calculan
const OPCIONES: { campo: keyof OpcionesBloqueo; titulo: string; ayuda: string; ejemplo: string }[] = [
  {
    campo: "ofertaDesdeFin",
    titulo: "Ofrecer la hora exacta en que termina este bloqueo",
    ayuda:
      "Apagado: las horas siguen la malla de siempre. Encendido: se ofrece la hora justo cuando termina el bloqueo.",
    ejemplo:
      "Tienes un bloqueo hasta las 2:05 y citas cada 40 minutos. Apagado: la siguiente hora es 2:20. Encendido: la siguiente hora es 2:05.",
  },
  {
    campo: "permiteCruce",
    titulo: "Permitir que una cita termine dentro de este bloqueo",
    ayuda:
      "Apagado: una cita nunca se cruza con este bloqueo. Encendido: puede empezar antes del bloqueo y terminar dentro de él, sin pasarse de donde termina.",
    ejemplo:
      "Tienes un bloqueo de 1:00 a 2:00. Encendido: una cita de 12:40 a 1:20 se permite. Apagado: esa cita no se ofrece.",
  },
];

// Opciones de hora de 5 en 5 desde "desde"; conCierre agrega "hasta" aunque no caiga en el paso
const horas = (desde: number, hasta: number, conCierre = false) => {
  const lista: number[] = [];
  for (let m = desde; m <= hasta; m += PASO) lista.push(m);
  if (conCierre && lista[lista.length - 1] !== hasta) lista.push(hasta);
  return lista.map((m) => ({ valor: m, etiqueta: minutosAHora(m) }));
};

const ATAJOS: { id: Atajo; texto: string }[] = [
  { id: "todos", texto: "Todos los días" },
  { id: "lunAVie", texto: "Lun a Vie" },
];

// "Bloquear horas": las mismas horas exactas en uno o varios días (no tienen que seguir las
// casillas de la tabla)
export default function FormularioHoras({ visible, descripcion, dias, onCerrar, onGuardar }: Props) {
  const { colors } = useAppTheme();
  const [elegidos, setElegidos] = useState<string[]>([]);
  const [desde, setDesde] = useState<number | null>(null);
  const [hasta, setHasta] = useState<number | null>(null);
  const [opciones, setOpciones] = useState<OpcionesBloqueo>(OPCIONES_APAGADAS);
  const [errores, setErrores] = useState<ErroresHoras>({});
  const [guardando, setGuardando] = useState(false);
  const [resumen, setResumen] = useState<ReturnType<typeof resumirResultados> | null>(null);
  // Evita un segundo envío por dos toques seguidos, antes de que se vea "guardando"
  const enviando = useRef(false);

  const elegidosDias = dias.filter((d) => elegidos.includes(d.clave));
  const rango = rangoComun(elegidosDias.map((d) => d.horario));

  const cerrar = () => {
    setElegidos([]);
    setDesde(null);
    setHasta(null);
    setOpciones(OPCIONES_APAGADAS);
    setErrores({});
    setResumen(null);
    onCerrar();
  };

  // Las horas elegidas quedan si caben en las horas en común de los nuevos días
  const cambiarDias = (claves: string[]) => {
    setElegidos(claves);
    const r = rangoComun(dias.filter((d) => claves.includes(d.clave)).map((d) => d.horario));
    if (desde !== null && (!r?.valido || desde < r.ini || desde >= r.fin)) setDesde(null);
    if (hasta !== null && (!r?.valido || hasta <= r.ini || hasta > r.fin)) setHasta(null);
    setErrores({});
  };

  const guardar = async () => {
    if (enviando.current) return;
    const e = validarHoras(rango, desde, hasta, minutosAHora);
    setErrores(e);
    if (Object.keys(e).length || desde === null || hasta === null) return;
    enviando.current = true;
    setGuardando(true);
    setResumen(null);
    const resultados = await onGuardar(elegidos, desde, hasta, opciones);
    enviando.current = false;
    setGuardando(false);
    const r = resumirResultados(resultados);
    if (r.todoBien) {
      cerrar();
      return;
    }
    // Los que ya se bloquearon no se deshacen: quedan elegidos solo los que fallaron, para que
    // volver a tocar BLOQUEAR no los repita
    setElegidos(resultados.filter((x) => !x.ok).map((x) => x.clave));
    setResumen(r);
  };

  const libres = !rango?.valido;

  return (
    <VentanaFormulario
      visible={visible}
      titulo="Bloquear horas"
      descripcion={descripcion}
      onCerrar={cerrar}
      ocupado={guardando}
    >
      <Text style={[s.etiqueta, { color: colors.textPrimary }]}>Días</Text>
      {dias.length ? (
        <>
          <View style={s.fila}>
            {ATAJOS.map((a) => {
              const claves = clavesDeAtajo(dias, a.id);
              if (!claves.length) return null;
              return (
                <Tocable
                  key={a.id}
                  accessibilityRole="button"
                  accessibilityLabel={a.texto}
                  accessibilityHint={`Elige ${a.id === "todos" ? "todos los días abiertos" : "los días abiertos de lunes a viernes"}`}
                  accessibilityState={{ disabled: guardando }}
                  disabled={guardando}
                  onPress={() => cambiarDias(claves)}
                  style={[s.chip, { backgroundColor: colors.cardBg, borderColor: colors.inputBorder }]}
                >
                  <Text style={[s.textoChip, { color: colors.textSecondary }]}>{a.texto}</Text>
                </Tocable>
              );
            })}
          </View>
          <View style={s.fila}>
            {dias.map((d) => {
              const activo = elegidos.includes(d.clave);
              return (
                <Tocable
                  key={d.clave}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: activo, disabled: guardando }}
                  aria-checked={activo}
                  accessibilityLabel={d.etiqueta}
                  accessibilityHint={activo ? "Quita este día" : "Agrega este día"}
                  disabled={guardando}
                  onPress={() => cambiarDias(alternarDia(dias, elegidos, d.clave))}
                  style={[
                    s.chip,
                    activo
                      ? { backgroundColor: colors.primary, borderColor: colors.primary }
                      : { backgroundColor: colors.cardBg, borderColor: colors.inputBorder },
                  ]}
                >
                  <Text style={[s.textoChip, { color: activo ? colors.onPrimary : colors.textSecondary }]}>
                    {d.corta}
                  </Text>
                </Tocable>
              );
            })}
          </View>
        </>
      ) : (
        <Text style={[s.nota, { color: colors.textSecondary }]}>
          No hay días abiertos para bloquear en esta semana.
        </Text>
      )}
      {errores.dias ? (
        <Text style={[s.nota, { color: colors.peligroTexto }]}>{errores.dias}</Text>
      ) : rango && !rango.valido ? (
        <Text style={[s.nota, { color: colors.peligroTexto }]}>
          Los días elegidos no tienen horas en común. Quita alguno.
        </Text>
      ) : rango?.distintos ? (
        <Text style={[s.nota, { color: colors.textSecondary }]}>
          Los horarios son distintos: solo las horas en común, de {minutosAHora(rango.ini)} a{" "}
          {minutosAHora(rango.fin)}.
        </Text>
      ) : null}

      <Desplegable
        etiqueta="Desde"
        ayuda="Elige la hora en que empieza el bloqueo"
        placeholder={elegidos.length ? "Elige la hora" : "Primero elige los días"}
        opciones={rango?.valido ? horas(rango.ini, rango.fin - 1) : []}
        valor={desde}
        onCambiar={(v) => {
          setDesde(v);
          setErrores((p) => ({ ...p, desde: undefined, hasta: undefined }));
        }}
        error={errores.desde}
        obligatorio
        deshabilitado={libres || guardando}
      />
      <Desplegable
        etiqueta="Hasta"
        ayuda="Elige la hora en que termina el bloqueo"
        placeholder={elegidos.length ? "Elige la hora" : "Primero elige los días"}
        opciones={rango?.valido ? horas(rango.ini + PASO, rango.fin, true) : []}
        valor={hasta}
        onCambiar={(v) => {
          setHasta(v);
          setErrores((p) => ({ ...p, hasta: undefined }));
        }}
        error={errores.hasta}
        obligatorio
        deshabilitado={libres || guardando}
      />

      {OPCIONES.map(({ campo, titulo, ayuda, ejemplo }) => (
        <View key={campo} style={[s.opcion, { borderTopColor: colors.cardBorder }]}>
          <View style={s.textosOpcion}>
            <Text style={[s.tituloOpcion, { color: colors.textPrimary }]}>{titulo}</Text>
            <Text style={[s.ayudaOpcion, { color: colors.textPrimary }]}>{ayuda}</Text>
            <Text style={[s.ejemplo, { color: colors.textSecondary }]}>{ejemplo}</Text>
          </View>
          <Switch
            accessibilityLabel={titulo}
            accessibilityHint="Enciende o apaga esta opción para este bloqueo"
            value={opciones[campo]}
            disabled={guardando}
            onValueChange={(valor) => setOpciones((o) => ({ ...o, [campo]: valor }))}
            trackColor={{ true: colors.primary, false: colors.inputBorder }}
            thumbColor={COLORES.blanco}
            {...({ activeThumbColor: COLORES.blanco } as any)}
          />
        </View>
      ))}

      {resumen ? (
        <View
          accessibilityLiveRegion="polite"
          style={[s.resumen, { borderColor: colors.cardBorder, backgroundColor: colors.cardBg }]}
        >
          {resumen.bloqueados.length ? (
            <Text style={[s.nota, { color: colors.exitoTexto }]}>
              Se bloquearon: {resumen.bloqueados.join(", ")}.
            </Text>
          ) : null}
          <Text style={[s.nota, { color: colors.peligroTexto }]}>No se bloquearon:</Text>
          {resumen.fallidos.map((f) => (
            <Text key={f.etiqueta} style={[s.nota, { color: colors.textPrimary }]}>
              • {f.etiqueta}: {f.mensaje}
            </Text>
          ))}
        </View>
      ) : null}

      <View style={s.botones}>
        {guardando ? (
          <ActivityIndicator color={colors.primaryText} />
        ) : (
          <BotonesFormulario
            tituloGuardar="BLOQUEAR"
            ayudaGuardar="Bloquea las horas elegidas en los días elegidos"
            onGuardar={guardar}
            onCancelar={cerrar}
          />
        )}
      </View>
    </VentanaFormulario>
  );
}

const s = StyleSheet.create({
  etiqueta: { fontSize: 14, fontWeight: "bold", marginTop: 4 },
  fila: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingVertical: 6 },
  chip: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  textoChip: { fontSize: 14, fontWeight: "600" },
  nota: { fontSize: 13, lineHeight: 18, marginBottom: 6 },
  opcion: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 4,
    marginBottom: 8,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  textosOpcion: { flex: 1 },
  tituloOpcion: { fontSize: 14, fontWeight: "600" },
  ayudaOpcion: { fontSize: 13, lineHeight: 18, marginTop: 4 },
  ejemplo: { fontSize: 12, lineHeight: 17, marginTop: 4 },
  resumen: { borderWidth: 1, borderRadius: 8, padding: 10, marginTop: 4 },
  botones: { marginTop: 8 },
});
