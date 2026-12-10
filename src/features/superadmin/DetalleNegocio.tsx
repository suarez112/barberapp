import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Boton from "@/components/ui/Boton";
import Tocable from "@/components/ui/Tocable";
import { useAppTheme } from "@/theme/ThemeProvider";
import { paisDeNegocio, textoUbicacion } from "@/utils/paisNegocio";
import { obtenerNegocio } from "./api";
import AccionNegocioModal, { TipoAccion } from "./components/AccionNegocioModal";
import EstadoCarga from "./components/EstadoCarga";
import InsigniaEstado from "./components/InsigniaEstado";
import EnlaceContacto from "./components/EnlaceContacto";
import Ficha from "./components/Ficha";
import {
  estadoNegocio,
  formatearFecha,
  formatearNumero,
  formatearPesos,
  nombreAccion,
  resumirDetalle,
  vencimientoNegocio,
} from "./formato";
import { useCargar } from "./useCargar";
import { useCelular } from "./useCelular";

const SUSCRIPCION: Record<string, string> = {
  trial: "Prueba gratuita",
  activa: "Activa",
  vencida: "Vencida",
  cancelada: "Cancelada",
};

// Texto de un campo: vacío, null o undefined se muestran como "—" (nunca "null")
const texto = (valor: string | null | undefined) => (valor?.trim() ? valor : "—");

type Props = { id: string; onVolver: () => void };

// Detalle de un negocio (solo cifras: nunca datos de sus clientes) y sus acciones
export default function DetalleNegocio({ id, onVolver }: Props) {
  const { colors } = useAppTheme();
  const celular = useCelular();
  const { datos: n, cargando, error, recargar } = useCargar((token, signal) => obtenerNegocio(token, id, signal), id);
  const [accion, setAccion] = useState<TipoAccion | null>(null);
  // Según el estado: "Vence en 3 días", "Venció hace 5 días", "Cancelado · pagado hasta 14 nov 2027"…
  const vencimiento = n ? vencimientoNegocio({ ...n, fechaFin: n.fechaFin ?? n.suscripcion.fechaFin }) : null;
  // Cancelado por su administrador (cuenta eliminada). Se mira el estado guardado y no solo el calculado,
  // porque un cancelado que además está suspendido se muestra como "Suspendido".
  const cancelado = n?.suscripcion.estadoGuardado === "cancelada";

  const volver = (
    <Tocable
      accessibilityRole="button"
      accessibilityLabel="Volver a negocios"
      accessibilityHint="Regresa a la lista de negocios"
      onPress={onVolver}
      style={styles.volver}
    >
      <Ionicons name="arrow-back" size={20} color={colors.primaryText} />
      <Text style={[styles.textoVolver, { color: colors.primaryText }]}>Volver a negocios</Text>
    </Tocable>
  );

  return (
    <View>
      {volver}
      <EstadoCarga cargando={cargando} error={error} hayDatos={n !== null} onReintentar={recargar}>
        {n ? (
          <View>
            <View style={[styles.titulo, celular && styles.tituloCelular]}>
              <View style={[styles.nombre, celular && styles.nombreCelular]}>
                <Text accessibilityRole="header" style={[styles.h1, celular && styles.h1Celular, { color: colors.textPrimary }]}>
                  {n.nombre}
                </Text>
                <Text style={[styles.codigo, { color: colors.textSecondary }]}>Código: {n.codigoAcceso}</Text>
              </View>
              <View style={styles.insignia}>
                <InsigniaEstado {...estadoNegocio(n.estado)} detalle={vencimiento?.detalle} lineas={2} />
              </View>
            </View>

            <View style={[styles.acciones, celular && styles.accionesCelular]}>
              {cancelado ? (
                // El backend rechaza Activar plan y Extender prueba en un negocio cancelado (409)
                <View style={[styles.aviso, { borderColor: colors.cardBorder, backgroundColor: colors.cardBg }]}>
                  <Ionicons name="information-circle-outline" size={18} color={colors.canceladoTexto} />
                  <Text style={[styles.textoAviso, { color: colors.textPrimary }]}>
                    Este negocio fue cancelado por su administrador
                  </Text>
                </View>
              ) : (
                <Boton
                  titulo="ACTIVAR PLAN"
                  ayuda="Abre una ventana para activar o cambiar el plan"
                  onPress={() => setAccion("plan")}
                  style={celular ? styles.accionCelular : styles.accion}
                />
              )}
              {!cancelado && n.suscripcion.estadoGuardado === "trial" ? (
                <Boton
                  titulo="EXTENDER PRUEBA"
                  ayuda="Abre una ventana para sumar días a la prueba gratuita"
                  variante="secundario"
                  onPress={() => setAccion("prueba")}
                  style={celular ? styles.accionCelular : styles.accion}
                />
              ) : null}
              {n.suspension ? (
                <Boton
                  titulo="REACTIVAR"
                  ayuda="Abre una ventana para quitar la suspensión"
                  variante="secundario"
                  onPress={() => setAccion("reactivar")}
                  style={celular ? styles.accionCelular : styles.accion}
                />
              ) : (
                <Boton
                  titulo="SUSPENDER"
                  ayuda="Abre una ventana para suspender el negocio"
                  variante="peligro"
                  onPress={() => setAccion("suspender")}
                  style={celular ? styles.accionCelular : styles.accion}
                />
              )}
            </View>

            <View style={[styles.rejilla, celular && styles.rejillaCelular]}>
              <Ficha
                titulo="Negocio"
                filas={[
                  ["Categoría", texto(n.categoria)],
                  ["Dirección", texto(n.direccion)],
                  // Venezuela: "Estado" y "Municipio" por separado, con los nombres del backend
                  ...(paisDeNegocio(n) === "VE"
                    ? ([
                        ["Estado", texto(n.departamento)],
                        ["Municipio", texto(n.municipio)],
                      ] as [string, string][])
                    : ([["Ubicación", texto(textoUbicacion([n.municipio, n.departamento], paisDeNegocio(n)))]] as [string, string][])),
                  ["Registro", formatearFecha(n.fechaRegistro)],
                  [
                    "Administrador(a)",
                    cancelado ? (
                      // Cuenta eliminada: es un dato, no un error (en gris, sin negrita)
                      <Text key="administradora" style={[styles.dato, { color: colors.textSecondary }]}>
                        {n.administradora?.nombre?.trim() || "Cuenta eliminada"}
                      </Text>
                    ) : (
                      texto(n.administradora?.nombre)
                    ),
                  ],
                  [
                    "Correo",
                    <EnlaceContacto
                      key="correo"
                      tipo="correo"
                      partir={celular}
                      valor={n.administradora?.correo}
                      nombre={n.administradora?.nombre?.trim() || n.nombre}
                    />,
                  ],
                  [
                    "WhatsApp",
                    <EnlaceContacto
                      key="whatsapp"
                      tipo="whatsapp"
                      partir={celular}
                      valor={n.contacto?.whatsappUrl ? n.contacto.whatsapp || "Abrir WhatsApp" : null}
                      href={n.contacto?.whatsappUrl}
                      nombre={n.nombre}
                    />,
                  ],
                ]}
              />
              <Ficha
                titulo="Suscripción"
                filas={[
                  ["Estado guardado", SUSCRIPCION[n.suscripcion.estadoGuardado] ?? texto(n.suscripcion.estadoGuardado)],
                  ["Nivel", texto(n.planEquipo?.nombre)],
                  ["Profesionales cobrados", formatearNumero(n.cupoUsado)],
                  ["Periodo", texto(n.plan)],
                  ["Último pago", formatearFecha(n.suscripcion.fechaPago)],
                  ["Fecha de fin", formatearFecha(n.fechaFin ?? n.suscripcion.fechaFin)],
                  ["Vencimiento", vencimiento?.texto ?? "—"],
                  ["Fin de la prueba", formatearFecha(n.suscripcion.finDePrueba)],
                  ["Días de prueba sumados", formatearNumero(n.suscripcion.diasPruebaSumados)],
                ]}
              />
              {n.suspension ? (
                <Ficha
                  titulo="Suspensión"
                  filas={[
                    ["Desde", formatearFecha(n.suspension.desde, true)],
                    ["Motivo", texto(n.suspension.motivo)],
                  ]}
                />
              ) : null}
              <Ficha
                titulo="Equipo"
                filas={[
                  ["Personas activas", formatearNumero(n.equipo.activos)],
                  ["Administradores", formatearNumero(n.equipo.administradores)],
                  ["Empleados", formatearNumero(n.equipo.empleados)],
                ]}
              />
              <Ficha
                titulo="Cifras"
                filas={[
                  ["Clientes", formatearNumero(n.cifras.clientes)],
                  ["Servicios", formatearNumero(n.cifras.servicios)],
                  ["Productos", formatearNumero(n.cifras.productos)],
                  ["Citas (total)", formatearNumero(n.cifras.citas.total)],
                  ["Confirmadas", formatearNumero(n.cifras.citas.confirmadas)],
                  ["Completadas", formatearNumero(n.cifras.citas.completadas)],
                  ["Canceladas", formatearNumero(n.cifras.citas.canceladas)],
                  ["Citas este mes", formatearNumero(n.cifras.citas.esteMes)],
                  ["Última cita", formatearFecha(n.cifras.citas.ultima)],
                  ["Ventas (total)", formatearPesos(n.cifras.ventas.total)],
                  ["Ventas este mes", formatearPesos(n.cifras.ventas.esteMes)],
                ]}
              />
              <Ficha
                titulo="Actividad reciente"
                apilada
                filas={
                  n.actividadReciente.length === 0
                    ? [["Sin acciones", "—"]]
                    : n.actividadReciente.map((a) => [
                        `${formatearFecha(a.fecha, true)} · ${nombreAccion(a.accion)}`,
                        [resumirDetalle(a.accion, a.detalle), a.motivo].filter(Boolean).join(" · ") || "—",
                      ])
                }
              />
            </View>

            {accion ? (
              <AccionNegocioModal
                tipo={accion}
                negocio={n}
                onCerrar={() => setAccion(null)}
                onHecho={() => {
                  setAccion(null);
                  recargar();
                }}
              />
            ) : null}
          </View>
        ) : null}
      </EstadoCarga>
    </View>
  );
}

const styles = StyleSheet.create({
  volver: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, marginBottom: 8, alignSelf: "flex-start" },
  textoVolver: { fontSize: 14, fontWeight: "600", textDecorationLine: "underline" },
  // La insignia pasa debajo del nombre cuando no caben en una fila (celular)
  titulo: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    columnGap: 16,
    rowGap: 8,
    marginBottom: 16,
  },
  nombre: { flexGrow: 1, flexShrink: 1, flexBasis: 220, minWidth: 0 },
  insignia: { flexShrink: 1, maxWidth: "100%" },
  h1: { fontSize: 26, fontWeight: "bold" },
  codigo: { fontSize: 14, marginTop: 4 },
  acciones: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginBottom: 24 },
  accion: { minWidth: 180, marginTop: 0 },
  aviso: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderRadius: 8,
    flexShrink: 1,
  },
  textoAviso: { fontSize: 14, fontWeight: "600", flexShrink: 1 },
  dato: { fontSize: 14, flexShrink: 1, textAlign: "right" },
  rejilla: { flexDirection: "row", flexWrap: "wrap", gap: 16 },
  // Celular: nombre, código e insignia uno debajo del otro; acciones a todo el ancho; fichas en una columna
  tituloCelular: { flexDirection: "column", alignItems: "flex-start" },
  nombreCelular: { flexBasis: "auto", alignSelf: "stretch" },
  h1Celular: { fontSize: 22 },
  accionesCelular: { flexDirection: "column", flexWrap: "nowrap", alignItems: "stretch" },
  accionCelular: { marginTop: 0 },
  rejillaCelular: { flexDirection: "column", flexWrap: "nowrap", gap: 12 },
});
