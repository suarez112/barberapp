import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import CampoTexto from "@/components/ui/CampoTexto";
import Selector from "@/components/ui/Selector";
import Tocable from "@/components/ui/Tocable";
import { useAppTheme } from "@/theme/ThemeProvider";
import { confirmar, avisar } from "@/utils/dialogos";
import {
  activarPlan,
  extenderPrueba,
  NegocioDetalle,
  Periodo,
  reactivarNegocio,
  suspenderNegocio,
} from "../api";
import { usePlanes } from "../../planes/usePlanes";
import { formatearFecha, formatearPesos } from "../formato";
import { useSuperadmin } from "../SuperadminContext";
import { calcularVistaPreviaPlan } from "../vistaPreviaPlan";
import ModalAccion from "./ModalAccion";

export type TipoAccion = "plan" | "prueba" | "suspender" | "reactivar";

type Props = {
  tipo: TipoAccion;
  negocio: NegocioDetalle;
  onCerrar: () => void;
  // Se llama después de que el backend aceptó la acción
  onHecho: () => void;
};

const PERIODOS = [
  { id: "mensual", label: "Mensual" },
  { id: "anual", label: "Anual" },
] as const;

const MOTIVO_MAX = 300;

// Atajos de "Extender prueba": rellenan "Días a sumar" (el campo sigue editable)
const DIAS_RAPIDOS = [7, 15, 30];

// Ejemplo del motivo según la acción
const EJEMPLO_MOTIVO: Record<TipoAccion, string> = {
  plan: "ej: renovación acordada con el negocio",
  prueba: "ej: necesita más días para configurar su equipo",
  suspender: "ej: uso indebido reportado por clientes",
  reactivar: "ej: se resolvió el problema que causó la suspensión",
};

type Errores = { dias?: string; motivo?: string };

// Ventana de una acción sobre un negocio: Activar plan, Extender prueba, Suspender o Reactivar.
// Suspender y Reactivar piden el motivo (obligatorio) y una confirmación final.
export default function AccionNegocioModal({ tipo, negocio, onCerrar, onHecho }: Props) {
  const { token, avisarError } = useSuperadmin();
  const { colors } = useAppTheme();
  // Precios públicos de los planes: con ellos se muestra el resultado antes de confirmar
  const { planes } = usePlanes();
  const [periodo, setPeriodo] = useState<Periodo>(negocio.plan ?? "mensual");
  const [dias, setDias] = useState("");
  const [motivo, setMotivo] = useState("");
  const [errores, setErrores] = useState<Errores>({});
  const [enviando, setEnviando] = useState(false);

  const motivoObligatorio = tipo === "suspender" || tipo === "reactivar";

  const validar = (): Errores => {
    const e: Errores = {};
    if (tipo === "prueba") {
      const n = Number(dias);
      if (!/^\d+$/.test(dias) || n < 1 || n > 365) e.dias = "Escribe un número entero de días entre 1 y 365.";
    }
    if (motivoObligatorio && !motivo.trim()) e.motivo = "Escribe el motivo: queda guardado en el registro de actividad.";
    return e;
  };

  const enviar = async () => {
    const e = validar();
    setErrores(e);
    if (Object.keys(e).length > 0) return;

    if (motivoObligatorio) {
      const seguir = await confirmar({
        titulo: tipo === "suspender" ? "¿Suspender este negocio?" : "¿Reactivar este negocio?",
        mensaje:
          tipo === "suspender"
            ? `${negocio.nombre} no podrá usarse ni recibirá reservas hasta que lo reactives.`
            : `${negocio.nombre} volverá a funcionar como estaba antes de la suspensión.`,
        destructivo: tipo === "suspender",
        textoAceptar: tipo === "suspender" ? "SUSPENDER" : "REACTIVAR",
      });
      if (!seguir) return;
    }

    const motivoLimpio = motivo.trim() || undefined;
    setEnviando(true);
    try {
      const respuesta =
        tipo === "plan"
          ? await activarPlan(token, negocio.id, {
              periodo,
              motivo: motivoLimpio,
            })
          : tipo === "prueba"
            ? await extenderPrueba(token, negocio.id, { dias: Number(dias), motivo: motivoLimpio })
            : tipo === "suspender"
              ? await suspenderNegocio(token, negocio.id, motivo.trim())
              : await reactivarNegocio(token, negocio.id, motivo.trim());
      avisar("Listo", respuesta.mensaje, "exito");
      onHecho();
    } catch (error) {
      setEnviando(false);
      avisarError("Acción sobre un negocio", error, "No se pudo completar");
    }
  };

  const vista = tipo === "plan" && planes ? calcularVistaPreviaPlan(negocio, periodo, planes) : null;

  const textos = {
    plan: {
      titulo: "Activar plan",
      descripcion: `Deja activo el plan de ${negocio.nombre} desde hoy. El nivel y el precio salen de los profesionales que atienden clientes. La fecha de fin cuenta desde el fin de la prueba o del plan vigente.`,
      boton: "ACTIVAR PLAN",
      ayuda: "Activa el plan del negocio con el periodo elegido",
    },
    prueba: {
      titulo: "Extender prueba",
      descripcion: `Suma días a la prueba gratuita de ${negocio.nombre}.`,
      boton: "EXTENDER PRUEBA",
      ayuda: "Agrega los días escritos a la prueba gratuita del negocio",
    },
    suspender: {
      titulo: "Suspender negocio",
      descripcion: "Mientras esté suspendido se comporta como uno vencido. No cambia su plan ni sus fechas.",
      boton: "SUSPENDER",
      ayuda: "Pide una confirmación y suspende el negocio",
    },
    reactivar: {
      titulo: "Reactivar negocio",
      descripcion: "Quita la suspensión. El plan y las fechas siguen como estaban.",
      boton: "REACTIVAR",
      ayuda: "Pide una confirmación y quita la suspensión del negocio",
    },
  }[tipo];

  return (
    <ModalAccion
      titulo={textos.titulo}
      descripcion={textos.descripcion}
      textoConfirmar={textos.boton}
      ayudaConfirmar={textos.ayuda}
      destructivo={tipo === "suspender"}
      enviando={enviando}
      onConfirmar={enviar}
      onCerrar={onCerrar}
    >
      {tipo === "plan" ? (
        <>
          <Selector opciones={PERIODOS} valor={periodo} onCambiar={setPeriodo} />
          {vista ? (
            <View
              accessible
              accessibilityLabel={`Resultado: plan ${vista.nivel} ${periodo}, ${formatearPesos(vista.precio)}, vence el ${formatearFecha(vista.fin)}. Es una estimación.`}
              style={[styles.resumen, { backgroundColor: colors.inputBg, borderColor: colors.cardBorder }]}
            >
              <View style={styles.resumenFila}>
                <Text style={[styles.resumenDato, { color: colors.textSecondary }]}>Precio ({periodo})</Text>
                <Text style={[styles.resumenValor, { color: colors.textPrimary }]}>{formatearPesos(vista.precio)}</Text>
              </View>
              <View style={styles.resumenFila}>
                <Text style={[styles.resumenDato, { color: colors.textSecondary }]}>Nueva fecha de fin</Text>
                <Text style={[styles.resumenValor, { color: colors.textPrimary }]}>{formatearFecha(vista.fin)}</Text>
              </View>
              <Text style={[styles.resumenNota, { color: colors.textSecondary }]}>
                Nivel {vista.nivel} según los profesionales de hoy. Lo confirma el servidor al activar.
              </Text>
            </View>
          ) : null}
        </>
      ) : null}
      {tipo === "prueba" ? (
        <View style={styles.rapidos}>
          {DIAS_RAPIDOS.map((n) => {
            const elegido = dias === String(n);
            return (
              <Tocable
                key={n}
                accessibilityRole="button"
                accessibilityLabel={`Sumar ${n} días`}
                accessibilityHint="Escribe ese número en Días a sumar"
                accessibilityState={{ selected: elegido }}
                onPress={() => {
                  setDias(String(n));
                  setErrores((p) => ({ ...p, dias: undefined }));
                }}
                style={[
                  styles.rapido,
                  {
                    borderColor: elegido ? colors.primary : colors.inputBorder,
                    backgroundColor: elegido ? colors.activoBg : colors.inputBg,
                  },
                ]}
              >
                <Text style={[styles.textoRapido, { color: colors.textPrimary }]}>+{n}</Text>
              </Tocable>
            );
          })}
        </View>
      ) : null}
      {tipo === "prueba" ? (
        <CampoTexto
          etiqueta="Días a sumar"
          obligatorio
          ayuda="Escribe cuántos días quieres agregar a la prueba, de 1 a 365"
          placeholder="ej: 7"
          value={dias}
          onChangeText={(t) => {
            setDias(t.replace(/\D/g, "").slice(0, 3));
            setErrores((p) => ({ ...p, dias: undefined }));
          }}
          error={errores.dias}
          keyboardType="number-pad"
        />
      ) : null}
      <CampoTexto
        etiqueta={motivoObligatorio ? "Motivo" : "Motivo (opcional)"}
        obligatorio={motivoObligatorio}
        ayuda="Queda guardado en el registro de actividad"
        placeholder={EJEMPLO_MOTIVO[tipo]}
        value={motivo}
        onChangeText={(t) => {
          setMotivo(t.slice(0, MOTIVO_MAX));
          setErrores((p) => ({ ...p, motivo: undefined }));
        }}
        error={errores.motivo}
        multiline
        maxLength={MOTIVO_MAX}
      />
    </ModalAccion>
  );
}

const styles = StyleSheet.create({
  resumen: { borderWidth: 1, borderRadius: 10, padding: 12, marginTop: 12, gap: 6 },
  resumenFila: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  resumenDato: { fontSize: 14 },
  resumenValor: { fontSize: 14, fontWeight: "bold", fontVariant: ["tabular-nums"] },
  resumenNota: { fontSize: 12, lineHeight: 17 },
  rapidos: { flexDirection: "row", gap: 8, marginBottom: 12 },
  rapido: { minHeight: 44, minWidth: 64, paddingHorizontal: 16, borderWidth: 1, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  textoRapido: { fontSize: 15, fontWeight: "bold" },
});
