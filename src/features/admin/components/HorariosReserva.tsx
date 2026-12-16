import { useState } from "react";
import { ActivityIndicator, StyleSheet, Switch, Text, View } from "react-native";
import Boton from "@/components/ui/Boton";
import { fondoBotonApagado, textoBotonApagado } from "@/components/ui/estiloBotonApagado";
import Desplegable from "@/components/ui/Desplegable";
import { useAppTheme } from "@/theme/ThemeProvider";
import { COLORES } from "@/theme/paleta";
import { duracionEnMinutos, horario24AMinutos, minutosAHora } from "@/utils/disponibilidad";
import { calcularHoras } from "@/utils/horasReserva";
import { useNegocio } from "../../negocio/NegocioProvider";
import { PerfilEmpresa } from "../../cuenta/api";
import {
  CambiosReserva,
  OpcionesBloqueo,
  cambiosReserva,
  hayCambios,
  opcionesElegidas,
} from "../opcionesReserva";

const INTERVALOS = [10, 20, 30, 40, 50, 60].map((m) => ({
  valor: m,
  etiqueta: m === 60 ? "Cada 60 minutos (1 hora)" : `Cada ${m} minutos`,
}));
const DIAS_LARGOS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const ORDEN_DIAS = [1, 2, 3, 4, 5, 6, 0];
const HORAS_EN_EJEMPLO = 4;

const INTERRUPTORES: { campo: keyof OpcionesBloqueo; titulo: string; ayuda: string; ejemplo: string }[] = [
  {
    campo: "bloqueoOfertaDesdeFin",
    titulo: "Ofrecer la hora exacta en que termina un bloqueo",
    ayuda:
      "Apagado: las horas siguen la malla de siempre. Encendido: se ofrece la hora justo cuando termina el bloqueo.",
    // Horas ilustrativas: no se calculan
    ejemplo:
      "Tienes un bloqueo hasta las 2:05 y citas cada 40 minutos. Apagado: la siguiente hora es 2:20. Encendido: la siguiente hora es 2:05.",
  },
  {
    campo: "bloqueoPermiteCruce",
    titulo: "Permitir que una cita termine dentro de un bloqueo",
    ayuda:
      "Apagado: una cita nunca se cruza con un bloqueo. Encendido: puede empezar antes del bloqueo y terminar dentro de él, sin pasarse de donde termina.",
    ejemplo:
      "Tienes un bloqueo de 1:00 a 2:00. Encendido: una cita de 12:40 a 1:20 se permite. Apagado: esa cita no se ofrece.",
  },
];

// 570 -> "9:30" (sin cero inicial ni AM/PM, como lo ven los clientes)
const horaCorta = (total: number) => {
  const h = Math.floor(total / 60) % 12 || 12;
  return `${h}:${String(total % 60).padStart(2, "0")}`;
};

// Primer día abierto de la semana (sin horario por día, el horario general)
const primerDiaAbierto = (perfil: PerfilEmpresa) => {
  if (!perfil.horario?.length)
    return { dia: null, apertura: perfil.horarioApertura, cierre: perfil.horarioCierre };
  for (const dia of ORDEN_DIAS) {
    const h = perfil.horario.find((x) => x.dia === dia);
    if (h?.abierto && h.apertura && h.cierre)
      return { dia, apertura: h.apertura, cierre: h.cierre };
  }
  return null;
};

// Las primeras horas que verían los clientes un día sin citas al reservar el servicio más corto, con la
// misma regla del backend: el intervalo contado desde la apertura (9:00 y 40 min: 9:00, 9:40, 10:20…)
const ejemploDeHoras = (apertura: number, cierre: number, intervalo: number, servicio: number) =>
  calcularHoras({
    apertura,
    cierre,
    ocupados: [],
    duracion: servicio,
    intervalo,
    servicioMasCorto: servicio,
  })
    .slice(0, HORAS_EN_EJEMPLO)
    .map((h) => h.inicio);

type Props = {
  perfil: PerfilEmpresa;
  // undefined = cargando; null = no se muestran (sin permiso o no cargaron)
  opcionesBloqueo: OpcionesBloqueo | null | undefined;
  errorOpciones: string | null;
  onGuardar: (cambios: CambiosReserva) => Promise<boolean>;
};

// "Horarios de reserva": cada cuánto pueden agendar los clientes
export default function HorariosReserva({ perfil, opcionesBloqueo, errorOpciones, onGuardar }: Props) {
  const { colors } = useAppTheme();
  const [elegido, setElegido] = useState(perfil.intervaloMinutos);
  // Interruptores tocados encima de lo guardado (al guardar, lo guardado los iguala)
  const [tocadas, setTocadas] = useState<Partial<OpcionesBloqueo>>({});
  const opciones = opcionesElegidas(opcionesBloqueo, tocadas);
  const [guardando, setGuardando] = useState(false);
  const { servicios } = useNegocio();
  // Sin servicios todavía, el ejemplo usa uno que dura lo mismo que el intervalo
  const masCorto = servicios.length
    ? Math.min(...servicios.map((x) => x.duracionMin ?? duracionEnMinutos(x.duracion)))
    : null;

  const abierto = primerDiaAbierto(perfil);
  const ejemplo = abierto
    ? ejemploDeHoras(
        horario24AMinutos(abierto.apertura),
        horario24AMinutos(abierto.cierre),
        elegido,
        masCorto ?? elegido,
      )
    : [];
  const cambios = cambiosReserva(
    { intervaloMinutos: perfil.intervaloMinutos, opciones: opcionesBloqueo },
    { intervaloMinutos: elegido, opciones },
  );
  const cambio = hayCambios(cambios);

  const guardar = async () => {
    if (guardando || !cambio) return;
    setGuardando(true);
    if (await onGuardar(cambios)) setTocadas({});
    setGuardando(false);
  };

  return (
    <View>
      <View style={[styles.tarjeta, { backgroundColor: colors.cardBg, borderColor: colors.cardBorder }]}>
        <Desplegable
          etiqueta="Cada cuánto pueden agendar tus clientes"
          ayuda="Elige cada cuántos minutos se ofrece una hora para reservar"
          placeholder="Elige el intervalo"
          opciones={INTERVALOS}
          valor={elegido}
          onCambiar={setElegido}
          deshabilitado={guardando}
        />
        {abierto ? (
          <View accessible accessibilityLabel={`Ejemplo. Tus clientes verán: ${ejemplo.map(minutosAHora).join(", ")}`}>
            <Text style={[styles.ejemplo, { color: colors.textPrimary }]}>
              Tus clientes verán: {ejemplo.map(horaCorta).join(", ")}…
            </Text>
            <Text style={[styles.nota, { color: colors.textSecondary }]}>
              Ejemplo con el horario del {abierto.dia === null ? "negocio" : DIAS_LARGOS[abierto.dia]} (
              {minutosAHora(horario24AMinutos(abierto.apertura))} a{" "}
              {minutosAHora(horario24AMinutos(abierto.cierre))}
              {masCorto ? `, servicio de ${masCorto} min` : ""}). Además, la app recomienda las
              horas que no dejan huecos entre citas.
            </Text>
          </View>
        ) : (
          <Text style={[styles.nota, { color: colors.textSecondary }]}>
            Abre al menos un día en el horario para ver el ejemplo.
          </Text>
        )}
        {opcionesBloqueo === undefined ? (
          <ActivityIndicator style={styles.cargando} color={colors.primaryText} />
        ) : null}
        {errorOpciones ? (
          <Text style={[styles.nota, { color: colors.peligroTexto }]}>
            No se pudieron cargar las opciones de los bloqueos. {errorOpciones}
          </Text>
        ) : null}
        {opciones
          ? INTERRUPTORES.map(({ campo, titulo, ayuda, ejemplo }) => (
              <View key={campo} style={[styles.opcion, { borderTopColor: colors.cardBorder }]}>
                <View style={styles.textos}>
                  <Text style={[styles.titulo, { color: colors.textPrimary }]}>{titulo}</Text>
                  <Text style={[styles.ayuda, { color: colors.textPrimary }]}>{ayuda}</Text>
                  <Text style={[styles.nota, { color: colors.textSecondary }]}>{ejemplo}</Text>
                </View>
                <Switch
                  accessibilityLabel={titulo}
                  accessibilityHint="Cambia la opción; se aplica al tocar Guardar horarios de reserva"
                  value={opciones[campo]}
                  disabled={guardando}
                  onValueChange={(valor) => setTocadas((t) => ({ ...t, [campo]: valor }))}
                  trackColor={{ true: colors.primary, false: colors.inputBorder }}
                  thumbColor={COLORES.blanco}
                  {...({ activeThumbColor: COLORES.blanco } as any)}
                />
              </View>
            ))
          : null}
      </View>
      <Boton
        titulo={guardando ? "GUARDANDO…" : "GUARDAR HORARIOS DE RESERVA"}
        ayuda="Guarda el intervalo y las opciones de los bloqueos"
        deshabilitado={!cambio || guardando}
        style={fondoBotonApagado(colors, !cambio || guardando)}
        textStyle={textoBotonApagado(colors, !cambio || guardando)}
        onPress={guardar}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tarjeta: { borderWidth: 1, borderRadius: 10, padding: 14, marginBottom: 6 },
  ejemplo: { fontSize: 14, fontWeight: "700", marginTop: 4 },
  nota: { fontSize: 12, marginTop: 4 },
  cargando: { marginTop: 12 },
  opcion: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 44,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  textos: { flex: 1 },
  titulo: { fontSize: 14, fontWeight: "600" },
  ayuda: { fontSize: 13, marginTop: 4 },
});
