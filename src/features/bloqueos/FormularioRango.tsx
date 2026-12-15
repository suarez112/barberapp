import BotonesFormulario from "@/components/ui/BotonesFormulario";
import Desplegable from "@/components/ui/Desplegable";
import VentanaFormulario from "@/components/ui/VentanaFormulario";
import { minutosAHora } from "@/utils/disponibilidad";
import { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useAppTheme } from "@/theme/ThemeProvider";

// Las horas del rango van de 5 en 5 minutos, contadas desde la apertura del día
const PASO_RANGO = 5;

// Un día que se puede elegir: una fecha ("Solo ese día") o un día de la semana ("Cada semana"),
// con su horario de atención en minutos desde la medianoche
export type DiaRango = {
  clave: string;
  etiqueta: string;
  horario: { ini: number; fin: number };
};

type Props = {
  visible: boolean;
  // "Solo ese día" o "Cada semana": lo que está elegido en la pantalla
  descripcion: string;
  dias: DiaRango[];
  onCerrar: () => void;
  // true si se guardó (el error ya lo mostró quien guarda, con el mensaje del servidor)
  onGuardar: (clave: string, desde: number, hasta: number) => Promise<boolean>;
};

// Opciones de hora de 5 en 5 desde la apertura; conCierre agrega el cierre aunque no caiga en el paso
const horas = (desde: number, hasta: number, conCierre = false) => {
  const lista: number[] = [];
  for (let m = desde; m <= hasta; m += PASO_RANGO) lista.push(m);
  if (conCierre && lista[lista.length - 1] !== hasta) lista.push(hasta);
  return lista.map((m) => ({ valor: m, etiqueta: minutosAHora(m) }));
};

// Bloqueo de un rango libre de horas (no tiene que seguir las casillas de la tabla)
export default function FormularioRango({ visible, descripcion, dias, onCerrar, onGuardar }: Props) {
  const { colors } = useAppTheme();
  const [clave, setClave] = useState<string | null>(null);
  const [desde, setDesde] = useState<number | null>(null);
  const [hasta, setHasta] = useState<number | null>(null);
  const [errores, setErrores] = useState<{ dia?: string; desde?: string; hasta?: string }>({});
  const [guardando, setGuardando] = useState(false);

  const dia = dias.find((d) => d.clave === clave) ?? null;

  const cerrar = () => {
    setClave(null);
    setDesde(null);
    setHasta(null);
    setErrores({});
    onCerrar();
  };

  const elegirDia = (c: string) => {
    setClave(c);
    // Las horas elegidas quedan si caben en el horario del nuevo día
    const h = dias.find((d) => d.clave === c)?.horario;
    if (h && desde !== null && (desde < h.ini || desde >= h.fin)) setDesde(null);
    if (h && hasta !== null && (hasta <= h.ini || hasta > h.fin)) setHasta(null);
    setErrores({});
  };

  const guardar = async () => {
    const e: typeof errores = {};
    if (!dia) e.dia = "Elige el día.";
    if (desde === null) e.desde = "Elige desde qué hora.";
    if (hasta === null) e.hasta = "Elige hasta qué hora.";
    else if (desde !== null && hasta <= desde) e.hasta = "«Hasta» debe ser después de «Desde».";
    if (dia && desde !== null && hasta !== null && !e.hasta) {
      const { ini, fin } = dia.horario;
      if (desde < ini || hasta > fin)
        e.hasta = `Debe estar dentro del horario: abre de ${minutosAHora(ini)} a ${minutosAHora(fin)}.`;
    }
    setErrores(e);
    if (Object.keys(e).length || !dia || desde === null || hasta === null) return;
    setGuardando(true);
    const ok = await onGuardar(dia.clave, desde, hasta);
    setGuardando(false);
    if (ok) cerrar();
  };

  return (
    <VentanaFormulario
      visible={visible}
      titulo="Bloquear un rango"
      descripcion={descripcion}
      onCerrar={cerrar}
      ocupado={guardando}
    >
      <Desplegable
        etiqueta="Día"
        ayuda="Elige el día que quieres bloquear"
        placeholder={dias.length ? "Elige el día" : "No hay días abiertos para bloquear en esta semana"}
        opciones={dias.map((d) => ({ valor: d.clave, etiqueta: d.etiqueta }))}
        valor={clave}
        onCambiar={elegirDia}
        error={errores.dia}
        obligatorio
        deshabilitado={guardando}
      />
      <Desplegable
        etiqueta="Desde"
        ayuda="Elige la hora en que empieza el bloqueo"
        placeholder={dia ? "Elige la hora" : "Primero elige el día"}
        opciones={dia ? horas(dia.horario.ini, dia.horario.fin - 1) : []}
        valor={desde}
        onCambiar={(v) => {
          setDesde(v);
          setErrores((p) => ({ ...p, desde: undefined, hasta: undefined }));
        }}
        error={errores.desde}
        obligatorio
        deshabilitado={!dia || guardando}
      />
      <Desplegable
        etiqueta="Hasta"
        ayuda="Elige la hora en que termina el bloqueo"
        placeholder={dia ? "Elige la hora" : "Primero elige el día"}
        opciones={dia ? horas(dia.horario.ini + PASO_RANGO, dia.horario.fin, true) : []}
        valor={hasta}
        onCambiar={(v) => {
          setHasta(v);
          setErrores((p) => ({ ...p, hasta: undefined }));
        }}
        error={errores.hasta}
        obligatorio
        deshabilitado={!dia || guardando}
      />
      <View style={s.botones}>
        {guardando ? (
          <ActivityIndicator color={colors.primaryText} />
        ) : (
          <BotonesFormulario
            tituloGuardar="BLOQUEAR"
            ayudaGuardar="Bloquea el rango de horas elegido"
            onGuardar={guardar}
            onCancelar={cerrar}
          />
        )}
      </View>
    </VentanaFormulario>
  );
}

const s = StyleSheet.create({
  botones: { marginTop: 8 },
});
