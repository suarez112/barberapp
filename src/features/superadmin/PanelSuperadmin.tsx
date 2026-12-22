import BotonCabecera from "@/components/layout/BotonCabecera";
import BotonTema from "@/components/layout/BotonTema";
import Tocable from "@/components/ui/Tocable";
import { APP_NOMBRE } from "@/config/app";
import { useAppTheme } from "@/theme/ThemeProvider";
import { avisar, confirmar } from "@/utils/dialogos";
import { Ionicons } from "@expo/vector-icons";
import { ComponentProps, useState } from "react";
import { useAtrasDelPanel } from "../panel/useAtrasDelPanel";
import {
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import ActividadSuperadmin from "./ActividadSuperadmin";
import CategoriasSuperadmin from "./CategoriasSuperadmin";
import AvisoInactividad from "./components/AvisoInactividad";
import MenuSecciones from "./components/MenuSecciones";
import InicioSuperadmin from "./InicioSuperadmin";
import NegociosSuperadmin from "./NegociosSuperadmin";
import PagosSuperadmin from "./PagosSuperadmin";
import PqrsSuperadmin from "./PqrsSuperadmin";
import PreciosSuperadmin from "./PreciosSuperadmin";
import { EstadoPqrs, FiltroEstado } from "./api";
import { useSuperadmin } from "./SuperadminContext";
import { MARGEN_CELULAR, useCelular } from "./useCelular";
import { useInactividad } from "./useInactividad";

type Seccion = "inicio" | "negocios" | "pagos" | "precios" | "pqrs" | "categorias" | "actividad";
type Icono = ComponentProps<typeof Ionicons>["name"];

const SECCIONES: { id: Seccion; texto: string; icono: Icono }[] = [
  { id: "inicio", texto: "Inicio", icono: "grid-outline" },
  { id: "negocios", texto: "Negocios", icono: "storefront-outline" },
  { id: "pagos", texto: "Pagos", icono: "card-outline" },
  { id: "precios", texto: "Precios", icono: "cash-outline" },
  { id: "pqrs", texto: "PQRS", icono: "chatbubble-ellipses-outline" },
  { id: "categorias", texto: "Categorías", icono: "pricetags-outline" },
  { id: "actividad", texto: "Actividad", icono: "list-outline" },
];

type PropsBoton = {
  icono: Icono;
  texto: string;
  ayuda: string;
  onPress: () => void;
  activo?: boolean;
  // Color del ícono y el texto cuando no está activo (ej. rojo en "Cerrar sesión")
  color?: string;
};

// Una opción del menú lateral
function BotonMenu({
  icono,
  texto,
  ayuda,
  onPress,
  activo = false,
  color,
}: PropsBoton) {
  const { colors } = useAppTheme();
  const colorTexto = activo ? colors.onPrimary : (color ?? colors.textPrimary);
  return (
    <Tocable
      accessibilityRole="button"
      accessibilityLabel={texto}
      accessibilityHint={ayuda}
      accessibilityState={{ selected: activo }}
      onPress={onPress}
      style={[styles.item, activo && { backgroundColor: colors.primary }]}
    >
      <Ionicons name={icono} size={22} color={colorTexto} />
      <Text style={[styles.textoItem, { color: colorTexto }]}>{texto}</Text>
    </Tocable>
  );
}

// Panel: en el computador, menú lateral a la izquierda y la sección elegida a la derecha.
// En el celular (menos de 980 px), cabecera compacta y las secciones en una hoja desde abajo.
export default function PanelSuperadmin() {
  const { colors, esOscuro, alternarTema } = useAppTheme();
  const { correo, salir } = useSuperadmin();
  const { height } = useWindowDimensions();
  const [seccion, setSeccion] = useState<Seccion>("inicio");
  // Negocio que se abre directo en Negocios (viene de los que vencen, en Inicio)
  const [negocioAbierto, setNegocioAbierto] = useState<string | null>(null);
  // Filtro con el que se abre una sección desde "Requiere atención" (Inicio)
  const [filtroNegocios, setFiltroNegocios] = useState<FiltroEstado | null>(null);
  const [filtroPqrs, setFiltroPqrs] = useState<EstadoPqrs | null>(null);
  const celular = useCelular();
  const [menuAbierto, setMenuAbierto] = useState(false);
  const { bottom } = useSafeAreaInsets();

  const cerrarSesion = async () => {
    const seguir = await confirmar({
      titulo: "¿Cerrar sesión?",
      mensaje:
        "Tendrás que escribir de nuevo tu contraseña y tu código de verificación.",
      textoAceptar: "CERRAR SESIÓN",
    });
    if (seguir) salir();
  };

  // A los 15 minutos sin actividad se cierra la sesión; un minuto antes se avisa
  const { segundosRestantes, seguirConectado } = useInactividad({
    onVencer: () => {
      salir();
      avisar(
        "Sesión cerrada",
        "Cerramos tu sesión por 15 minutos sin actividad. Inicia sesión de nuevo.",
        "aviso",
      );
    },
  });

  const irA = (id: Seccion) => {
    setMenuAbierto(false);
    setNegocioAbierto(null);
    setFiltroNegocios(null);
    setFiltroPqrs(null);
    setSeccion(id);
  };

  const verNegocio = (id: string) => {
    setNegocioAbierto(id);
    setSeccion("negocios");
  };

  // Atrás: cierra el detalle del negocio, luego vuelve a Inicio y en Inicio pide cerrar sesión
  useAtrasDelPanel({
    internoAbierto: seccion === "negocios" && negocioAbierto !== null,
    cerrarInterno: () => setNegocioAbierto(null),
    enInicial: seccion === "inicio",
    irAInicial: () => irA("inicio"),
    preguntarSalir: cerrarSesion,
  });

  const verPorVencer = () => {
    irA("negocios");
    setFiltroNegocios("por_vencer");
  };

  const verPqrs = (estado: EstadoPqrs) => {
    irA("pqrs");
    setFiltroPqrs(estado);
  };

  const contenido = (
    <ScrollView
      style={styles.contenido}
      contentContainerStyle={[
        styles.contenidoInterno,
        // En el celular el final del contenido no queda bajo la barra del sistema
        celular && [styles.contenidoMovil, { paddingBottom: 32 + bottom }],
      ]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.columna}>
        {/* Cada sección carga sus datos al abrirse */}
        {seccion === "inicio" && (
          <InicioSuperadmin onVerNegocio={verNegocio} onVerPorVencer={verPorVencer} onVerPqrs={verPqrs} />
        )}
        {seccion === "negocios" && (
          <NegociosSuperadmin abierto={negocioAbierto} onAbrir={setNegocioAbierto} estadoInicial={filtroNegocios} />
        )}
        {seccion === "pagos" && <PagosSuperadmin />}
        {seccion === "precios" && <PreciosSuperadmin />}
        {seccion === "pqrs" && <PqrsSuperadmin estadoInicial={filtroPqrs} />}
        {seccion === "categorias" && <CategoriasSuperadmin />}
        {seccion === "actividad" && <ActividadSuperadmin />}
      </View>
    </ScrollView>
  );

  const aviso =
    segundosRestantes !== null ? (
      <AvisoInactividad segundos={segundosRestantes} onSeguir={seguirConectado} onSalir={salir} />
    ) : null;

  const textoSeccion = SECCIONES.find((s) => s.id === seccion)?.texto ?? "";

  if (celular) {
    return (
      <View style={[styles.paginaCelular, { backgroundColor: colors.bg, height }]}>
        <View style={[styles.barra, { backgroundColor: colors.headerBg, borderBottomColor: colors.cardBorder }]}>
          <BotonCabecera
            icono="menu-outline"
            etiqueta="Menú del panel"
            ayuda={`Abre las secciones del panel. Estás en ${textoSeccion}`}
            onPress={() => setMenuAbierto(true)}
          />
          <View style={styles.tituloBarra}>
            <Text numberOfLines={1} style={[styles.marcaBarra, { color: colors.textSecondary }]}>
              {APP_NOMBRE.toUpperCase()}
            </Text>
            <Text accessibilityRole="header" numberOfLines={1} style={[styles.seccionBarra, { color: colors.primaryText }]}>
              {textoSeccion}
            </Text>
          </View>
          <BotonTema />
        </View>
        {contenido}
        <MenuSecciones
          visible={menuAbierto}
          secciones={SECCIONES}
          activa={seccion}
          correo={correo}
          onElegir={irA}
          onSalir={() => {
            setMenuAbierto(false);
            cerrarSesion();
          }}
          onCerrar={() => setMenuAbierto(false)}
        />
        {aviso}
      </View>
    );
  }

  return (
    // La altura de la ventana fija el panel: el menú queda a la vista y solo el contenido se desplaza
    <View style={[styles.pagina, { backgroundColor: colors.bg, height }]}>
      <View
        style={[
          styles.menu,
          { backgroundColor: colors.headerBg, borderColor: colors.cardBorder },
        ]}
      >
        <Text style={[styles.marca, { color: colors.primaryText }]}>{APP_NOMBRE.toUpperCase()}</Text>
        <View style={styles.items}>
          {SECCIONES.map((s) => (
            <BotonMenu
              key={s.id}
              icono={s.icono}
              texto={s.texto}
              ayuda={`Muestra la sección ${s.texto}`}
              onPress={() => irA(s.id)}
              activo={seccion === s.id}
            />
          ))}
        </View>
        <View style={[styles.pie, { borderColor: colors.cardBorder }]}>
          <Text numberOfLines={1} style={[styles.correo, { color: colors.textSecondary }]}>
            {correo}
          </Text>
          <BotonMenu
            icono={esOscuro ? "sunny-outline" : "moon-outline"}
            texto={esOscuro ? "Tema claro" : "Tema oscuro"}
            ayuda="Cambia los colores del panel entre claro y oscuro"
            onPress={alternarTema}
          />
          <BotonMenu
            icono="log-out-outline"
            texto="Cerrar sesión"
            ayuda="Pide confirmación y cierra tu sesión"
            onPress={cerrarSesion}
            color={colors.peligroTexto}
          />
        </View>
      </View>

      {contenido}
      {aviso}
    </View>
  );
}

const styles = StyleSheet.create({
  pagina: { flexDirection: "row" },
  paginaCelular: { flexDirection: "column" },
  // Cabecera del celular: mismo alto (56) y botones de 44 px que la del panel de Admin
  barra: { flexDirection: "row", alignItems: "center", gap: 8, height: 56, paddingHorizontal: 12, borderBottomWidth: 1 },
  tituloBarra: { flex: 1, minWidth: 0, paddingHorizontal: 4 },
  marcaBarra: { fontSize: 12, fontWeight: "bold", letterSpacing: 1.2 },
  seccionBarra: { fontSize: 16, fontWeight: "bold" },
  menu: {
    width: 240,
    borderRightWidth: 1,
    paddingVertical: 24,
    paddingHorizontal: 12,
  },
  marca: {
    fontSize: 16,
    fontWeight: "bold",
    letterSpacing: 1.5,
    paddingHorizontal: 12,
    marginBottom: 24,
  },
  items: { flex: 1, gap: 4 },
  pie: { gap: 4, borderTopWidth: 1, paddingTop: 12 },
  correo: { fontSize: 12, paddingHorizontal: 12, marginBottom: 8 },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  textoItem: { fontSize: 15, fontWeight: "600" },
  // minWidth 0: sin esto, una tabla ancha estira la columna más que la ventana y se corta en vez de desplazarse
  contenido: { flex: 1, minWidth: 0 },
  contenidoInterno: { padding: 32 },
  contenidoMovil: { padding: MARGEN_CELULAR },
  columna: { width: "100%", maxWidth: 1200, alignSelf: "center" },
});
