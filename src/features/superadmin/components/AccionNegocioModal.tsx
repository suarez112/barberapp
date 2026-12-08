import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import CampoPrecio from "@/components/ui/CampoPrecio";
import CampoTexto from "@/components/ui/CampoTexto";
import Desplegable from "@/components/ui/Desplegable";
import Selector from "@/components/ui/Selector";
import Tocable from "@/components/ui/Tocable";
import { describirError, esEstado } from "@/services/api/errores";
import { useAppTheme } from "@/theme/ThemeProvider";
import { confirmar, avisar } from "@/utils/dialogos";
import { formatearPrecioEscrito, leerPrecio } from "@/utils/formato";
import {
  activarPlan,
  extenderPrueba,
  MetodoPagoManual,
  NegocioDetalle,
  Periodo,
  reactivarNegocio,
  suspenderNegocio,
} from "../api";
import { usePlanes } from "../../planes/usePlanes";
import { formatearFecha, formatearPesos, METODOS_PAGO } from "../formato";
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
const REFERENCIA_MAX = 100;

// Cómo se pagó la activación. Ninguno viene elegido: hay que escoger uno a propósito.
const METODOS: { valor: MetodoPagoManual; etiqueta: string }[] = [
  { valor: "transferencia", etiqueta: METODOS_PAGO.transferencia },
  { valor: "efectivo", etiqueta: METODOS_PAGO.efectivo },
  { valor: "cortesia", etiqueta: METODOS_PAGO.cortesia },
];

// Atajos de "Extender prueba": rellenan "Días a sumar" (el campo sigue editable)
const DIAS_RAPIDOS = [7, 15, 30];

// Ejemplo del motivo según la acción
const EJEMPLO_MOTIVO: Record<TipoAccion, string> = {
  plan: "ej: renovación acordada con el negocio",
  prueba: "ej: necesita más días para configurar su equipo",
  suspender: "ej: uso indebido reportado por clientes",
  reactivar: "ej: se resolvió el problema que causó la suspensión",
};

type Errores = { dias?: string; motivo?: string; metodo?: string; monto?: string };

// Ventana de una acción sobre un negocio: Activar plan, Extender prueba, Suspender o Reactivar.
// Suspender y Reactivar piden el motivo (obligatorio) y una confirmación final.
// Activar plan pide cómo se pagó (y lo cobrado) y confirma con un resumen en una línea.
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
  // Activar plan: cómo se pagó, lo cobrado ("60.000", editable) y la referencia del pago
  const [metodo, setMetodo] = useState<MetodoPagoManual | null>(null);
  const [monto, setMonto] = useState("");
  // Mientras no se edite, el monto sigue al precio de lista del periodo elegido
  const [montoEditado, setMontoEditado] = useState(false);
  const [referencia, setReferencia] = useState("");
  // Error del servidor (datos rechazados o conflicto) que se lee dentro de la ventana
  const [errorServidor, setErrorServidor] = useState<string | null>(null);

  const motivoObligatorio = tipo === "suspender" || tipo === "reactivar";
  const vista = tipo === "plan" && planes ? calcularVistaPreviaPlan(negocio, periodo, planes) : null;
  const conMonto = metodo === "transferencia" || metodo === "efectivo";
  const textoMonto = montoEditado || !vista ? monto : formatearPrecioEscrito(String(vista.precio));
  const montoValor = leerPrecio(textoMonto);
  const montoValido = Number.isFinite(montoValor) && montoValor > 0;
  // Activar plan sigue apagado hasta elegir el método y, si lo pide, escribir un monto mayor que 0
  const bloqueado = tipo === "plan" && (metodo === null || (conMonto && !montoValido));

  const validar = (): Errores => {
    const e: Errores = {};
    if (tipo === "prueba") {
      const n = Number(dias);
      if (!/^\d+$/.test(dias) || n < 1 || n > 365) e.dias = "Escribe un número entero de días entre 1 y 365.";
    }
    if (motivoObligatorio && !motivo.trim()) e.motivo = "Escribe el motivo: queda guardado en el registro de actividad.";
    if (tipo === "plan") {
      if (!metodo) e.metodo = "Elige cómo se pagó.";
      else if (conMonto && !montoValido) e.monto = "Escribe el monto cobrado, mayor que $0.";
    }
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

    if (tipo === "plan" && metodo) {
      // Confirmación final en una línea: plan, periodo, negocio, método y monto
      const plan = vista ? `Plan ${vista.nivel} ${periodo}` : `Plan ${periodo}`;
      const cobro = conMonto ? formatearPesos(montoValor) : "$0";
      const seguir = await confirmar({
        titulo: "¿Activar este plan?",
        mensaje: `${plan} · ${negocio.nombre} · ${METODOS_PAGO[metodo]} · ${cobro}`,
        textoAceptar: "ACTIVAR PLAN",
      });
      if (!seguir) return;
    }

    const motivoLimpio = motivo.trim() || undefined;
    setEnviando(true);
    setErrorServidor(null);
    try {
      const respuesta =
        tipo === "plan"
          ? await activarPlan(token, negocio.id, {
              periodo,
              motivo: motivoLimpio,
              metodoPago: metodo ?? undefined,
              // La cortesía no lleva monto: el servidor guarda 0
              monto: conMonto ? montoValor : undefined,
              referenciaPago: conMonto ? referencia.trim() || undefined : undefined,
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
      // En Activar plan, los datos rechazados (400) y los conflictos (409) se leen dentro de la ventana
      if (tipo === "plan" && (esEstado(error, 400) || esEstado(error, 409))) {
        setErrorServidor(describirError(error, { titulo: "No se pudo activar", porDefecto: "Revisa los datos." }).mensaje);
        return;
      }
      avisarError("Acción sobre un negocio", error, "No se pudo completar");
    }
  };

  const textos = {
    plan: {
      titulo: "Activar plan",
      descripcion: `Deja activo el plan de ${negocio.nombre} desde hoy. El nivel y el precio salen de los profesionales que atienden clientes. La fecha de fin cuenta desde el fin de la prueba o del plan vigente.`,
      boton: "ACTIVAR PLAN",
      ayuda: bloqueado
        ? "Elige cómo se pagó y el monto para poder activar el plan"
        : "Pide una confirmación y activa el plan del negocio con el periodo elegido",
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
      bloqueado={bloqueado}
      error={errorServidor}
      onConfirmar={enviar}
      onCerrar={onCerrar}
    >
      {tipo === "plan" ? (
        <>
          <Selector
            opciones={PERIODOS}
            valor={periodo}
            onCambiar={(p) => {
              setPeriodo(p);
              setErrorServidor(null);
            }}
          />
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
          <Desplegable
            etiqueta="Cómo se pagó"
            obligatorio
            ayuda="Elige si el negocio pagó por transferencia, en efectivo o si es una cortesía"
            placeholder="Elige el método de pago"
            opciones={METODOS}
            valor={metodo}
            onCambiar={(m) => {
              setMetodo(m);
              setErrores((p) => ({ ...p, metodo: undefined, monto: undefined }));
              setErrorServidor(null);
            }}
            error={errores.metodo}
            deshabilitado={enviando}
            style={styles.metodo}
          />
          {conMonto ? (
            <>
              <CampoPrecio
                etiqueta="Monto cobrado"
                obligatorio
                ayuda="Lo que pagó el negocio, en pesos. Trae el precio de lista: cámbialo si cobraste otro valor"
                placeholder="ej: 60.000"
                value={textoMonto}
                onChangeText={(t) => {
                  setMonto(t);
                  setMontoEditado(true);
                  setErrores((p) => ({ ...p, monto: undefined }));
                  setErrorServidor(null);
                }}
                error={errores.monto ?? (textoMonto && !montoValido ? "El monto debe ser mayor que $0." : null)}
              />
              <CampoTexto
                etiqueta="Referencia (opcional)"
                ayuda="Número de la transferencia o del recibo, para encontrar el pago después. Máximo 100 caracteres"
                placeholder="ej: 123456"
                value={referencia}
                onChangeText={(t) => {
                  setReferencia(t.slice(0, REFERENCIA_MAX));
                  setErrorServidor(null);
                }}
                maxLength={REFERENCIA_MAX}
                autoCapitalize="none"
              />
            </>
          ) : null}
          {metodo === "cortesia" ? (
            <View
              accessible
              accessibilityLabel="Monto: 0 pesos. No cuenta como ingreso."
              style={[styles.cortesia, { backgroundColor: colors.inputBg, borderColor: colors.cardBorder }]}
            >
              <View style={styles.resumenFila}>
                <Text style={[styles.resumenDato, { color: colors.textSecondary }]}>Monto</Text>
                <Text style={[styles.resumenValor, { color: colors.textPrimary }]}>$0</Text>
              </View>
              <Text style={[styles.resumenNota, { color: colors.textSecondary }]}>No cuenta como ingreso.</Text>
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
  metodo: { marginTop: 16 },
  cortesia: { borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 16, gap: 6 },
  rapidos: { flexDirection: "row", gap: 8, marginBottom: 12 },
  rapido: { minHeight: 44, minWidth: 64, paddingHorizontal: 16, borderWidth: 1, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  textoRapido: { fontSize: 15, fontWeight: "bold" },
});
