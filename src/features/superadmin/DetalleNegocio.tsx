import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Boton from "@/components/ui/Boton";
import Tocable from "@/components/ui/Tocable";
import { useAppTheme } from "@/theme/ThemeProvider";
import { obtenerNegocio } from "./api";
import AccionNegocioModal, { TipoAccion } from "./components/AccionNegocioModal";
import EstadoCarga from "./components/EstadoCarga";
import InsigniaEstado from "./components/InsigniaEstado";
import EnlaceContacto from "./components/EnlaceContacto";
import Ficha from "./components/Ficha";
import {
  diasHastaFin,
  ESTADOS_NEGOCIO,
  formatearFecha,
  formatearNumero,
  formatearPesos,
  nombreAccion,
  resumirDetalle,
  textoVencimiento,
} from "./formato";
import { useCargar } from "./useCargar";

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
  const { datos: n, cargando, error, recargar } = useCargar((token, signal) => obtenerNegocio(token, id, signal), id);
  const [accion, setAccion] = useState<TipoAccion | null>(null);
  // "Venció hace 5 días", "Vence hoy" o "Vence en 3 días"
  const vencimiento = n ? textoVencimiento(diasHastaFin(n)) : "—";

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
            <View style={styles.titulo}>
              <View style={styles.nombre}>
                <Text accessibilityRole="header" style={[styles.h1, { color: colors.textPrimary }]}>
                  {n.nombre}
                </Text>
                <Text style={[styles.codigo, { color: colors.textSecondary }]}>Código: {n.codigoAcceso}</Text>
              </View>
              <InsigniaEstado {...ESTADOS_NEGOCIO[n.estado]} detalle={vencimiento === "—" ? undefined : vencimiento} />
            </View>

            <View style={styles.acciones}>
              {n.suscripcion.estadoGuardado !== "cancelada" ? (
                <Boton
                  titulo="ACTIVAR PLAN"
                  ayuda="Abre una ventana para activar o cambiar el plan"
                  onPress={() => setAccion("plan")}
                  style={styles.accion}
                />
              ) : null}
              {n.suscripcion.estadoGuardado === "trial" ? (
                <Boton
                  titulo="EXTENDER PRUEBA"
                  ayuda="Abre una ventana para sumar días a la prueba gratuita"
                  variante="secundario"
                  onPress={() => setAccion("prueba")}
                  style={styles.accion}
                />
              ) : null}
              {n.suspension ? (
                <Boton
                  titulo="REACTIVAR"
                  ayuda="Abre una ventana para quitar la suspensión"
                  variante="secundario"
                  onPress={() => setAccion("reactivar")}
                  style={styles.accion}
                />
              ) : (
                <Boton
                  titulo="SUSPENDER"
                  ayuda="Abre una ventana para suspender el negocio"
                  variante="peligro"
                  onPress={() => setAccion("suspender")}
                  style={styles.accion}
                />
              )}
            </View>

            <View style={styles.rejilla}>
              <Ficha
                titulo="Negocio"
                filas={[
                  ["Categoría", texto(n.categoria)],
                  ["Dirección", texto(n.direccion)],
                  ["Ubicación", texto([n.municipio, n.departamento].filter(Boolean).join(", "))],
                  ["Registro", formatearFecha(n.fechaRegistro)],
                  ["Administrador(a)", texto(n.administradora?.nombre)],
                  [
                    "Correo",
                    <EnlaceContacto
                      key="correo"
                      tipo="correo"
                      valor={n.administradora?.correo}
                      nombre={n.administradora?.nombre?.trim() || n.nombre}
                    />,
                  ],
                  [
                    "WhatsApp",
                    <EnlaceContacto
                      key="whatsapp"
                      tipo="whatsapp"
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
                  ["Vencimiento", vencimiento],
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
  titulo: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 16, marginBottom: 16 },
  nombre: { flex: 1 },
  h1: { fontSize: 26, fontWeight: "bold" },
  codigo: { fontSize: 14, marginTop: 4 },
  acciones: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginBottom: 24 },
  accion: { minWidth: 180, marginTop: 0 },
  rejilla: { flexDirection: "row", flexWrap: "wrap", gap: 16 },
});
