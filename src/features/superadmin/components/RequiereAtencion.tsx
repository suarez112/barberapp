import { Ionicons } from "@expo/vector-icons";
import { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import Boton from "@/components/ui/Boton";
import Tocable from "@/components/ui/Tocable";
import { useAppTheme } from "@/theme/ThemeProvider";
import { EstadisticasPlataforma, IngresosPlataforma } from "../api";
import { formatearNumero, formatearPesos, vencimientoNegocio } from "../formato";

export type PqrsPendientes = { recibidas: number; enProceso: number };

type Props = {
  // null mientras cargan (o si fallaron: el error se muestra en su sección, más abajo)
  vencen: EstadisticasPlataforma["vencenEn7Dias"] | null;
  pqrs: PqrsPendientes | null;
  cargos: IngresosPlataforma["cargosProporcionalesDelMes"] | null;
  onVerNegocio: (id: string) => void;
  onVerPorVencer: () => void;
  onVerPqrs: (estado: "recibida" | "en_proceso") => void;
};

// "Vence hoy" o "Vence en 3 días" (aquí solo llegan negocios en prueba o activos: nunca cancelados ni vencidos)
const dias = (n: Parameters<typeof vencimientoNegocio>[0]) => vencimientoNegocio(n).texto;

// Lo primero del Inicio: lo que pide una acción del superadmin, con su acceso directo
export default function RequiereAtencion({ vencen, pqrs, cargos, onVerNegocio, onVerPorVencer, onVerPqrs }: Props) {
  const { colors } = useAppTheme();
  const sinResolver = pqrs ? pqrs.recibidas + pqrs.enProceso : null;

  const bloque = (titulo: string, cantidad: number | null, detalle: string, accion?: ReactNode, extra?: ReactNode) => (
    <View style={[styles.bloque, { borderColor: colors.cardBorder }]}>
      <View accessible accessibilityLabel={`${titulo}: ${cantidad === null ? "cargando" : formatearNumero(cantidad)}. ${detalle}`}>
        <Text style={[styles.titulo, { color: colors.textSecondary }]}>{titulo}</Text>
        <Text
          style={[
            styles.cantidad,
            { color: cantidad ? colors.avisoTexto : colors.textPrimary },
          ]}
        >
          {cantidad === null ? "—" : formatearNumero(cantidad)}
        </Text>
        <Text style={[styles.detalle, { color: colors.textSecondary }]}>{detalle}</Text>
      </View>
      {extra}
      {accion}
    </View>
  );

  return (
    <View style={[styles.tarjeta, { backgroundColor: colors.cardBg, borderColor: colors.cardBorder }]}>
      <Text accessibilityRole="header" style={[styles.encabezado, { color: colors.textPrimary }]}>
        Requiere atención
      </Text>
      <View style={styles.bloques}>
        {bloque(
          "Negocios que vencen en 7 días",
          vencen?.total ?? null,
          vencen && vencen.total === 0 ? "Ninguno vence esta semana." : "Avísales antes de que pierdan el acceso.",
          vencen && vencen.total > 0 ? (
            <Boton
              titulo="VER TODOS"
              ayuda="Abre Negocios filtrado por los que están por vencer"
              variante="secundario"
              onPress={onVerPorVencer}
              style={styles.boton}
            />
          ) : undefined,
          vencen && vencen.negocios.length > 0 ? (
            <View style={styles.lista}>
              {vencen.negocios.slice(0, 3).map((n) => (
                <Tocable
                  key={n.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${n.nombre}, ${dias(n).toLowerCase()}`}
                  accessibilityHint="Abre el detalle del negocio"
                  onPress={() => onVerNegocio(n.id)}
                  style={[styles.negocio, { borderColor: colors.cardBorder }]}
                >
                  <Text numberOfLines={1} style={[styles.negocioNombre, { color: colors.textPrimary }]}>
                    {n.nombre}
                  </Text>
                  <Text style={[styles.negocioDias, { color: colors.avisoTexto }]}>{dias(n)}</Text>
                  <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
                </Tocable>
              ))}
            </View>
          ) : undefined,
        )}
        {bloque(
          "PQRS sin resolver",
          sinResolver,
          pqrs ? `${formatearNumero(pqrs.recibidas)} recibidas · ${formatearNumero(pqrs.enProceso)} en proceso` : "Recibidas y en proceso.",
          pqrs && sinResolver ? (
            <Boton
              titulo="RESPONDER PQRS"
              ayuda="Abre PQRS filtrado por las que faltan por responder"
              variante="secundario"
              onPress={() => onVerPqrs(pqrs.recibidas > 0 ? "recibida" : "en_proceso")}
              style={styles.boton}
            />
          ) : undefined,
        )}
        {/* Cargos 'pendiente' creados este mes (GET /superadmin/ingresos): con el cobro por la pasarela, un
            profesional nuevo se paga al agregarlo y su cargo nace pagado; los pendientes son del cobro anterior
            y no se cobran: se dan por pagados al activar o renovar el plan. Sin ninguno, no se muestra. */}
        {cargos && cargos.pendientes.cantidad > 0
          ? bloque(
              "Cargos antiguos sin pagar del mes",
              cargos.pendientes.cantidad,
              `${formatearPesos(cargos.pendientes.total)} en cargos de este mes que no pasaron por la pasarela (cobro anterior). No se cobran: quedan pagados cuando el negocio activa o renueva su plan.`,
            )
          : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tarjeta: { borderWidth: 1, borderRadius: 12, padding: 20, marginBottom: 16 },
  encabezado: { fontSize: 16, fontWeight: "bold", marginBottom: 12 },
  bloques: { flexDirection: "row", flexWrap: "wrap", gap: 16 },
  // Se encoge en celulares angostos en vez de salirse de la tarjeta
  bloque: { flexGrow: 1, flexShrink: 1, flexBasis: 280, minWidth: 0, gap: 8 },
  titulo: { fontSize: 13, fontWeight: "600" },
  cantidad: { fontSize: 30, fontWeight: "bold", marginTop: 2, fontVariant: ["tabular-nums"] },
  detalle: { fontSize: 13, lineHeight: 18 },
  boton: { alignSelf: "flex-start", minHeight: 44, marginTop: 0 },
  lista: { borderTopWidth: 0 },
  negocio: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, borderBottomWidth: 1 },
  negocioNombre: { flex: 1, fontSize: 14, fontWeight: "600" },
  negocioDias: { fontSize: 13, fontWeight: "bold" },
});
