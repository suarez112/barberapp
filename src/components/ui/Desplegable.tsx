import { Ionicons } from "@expo/vector-icons";
import { ComponentRef, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  FlatList,
  Modal,
  Platform,
  Pressable,
  PressableStateCallbackType,
  StyleProp,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppTheme } from "../../theme/ThemeProvider";
import CampoTexto from "./CampoTexto";
import { atributosError, idMensajeError } from "./errorAccesible";
import Tocable from "./Tocable";
import { COLORES } from "@/theme/paleta";
import { useEscapeCierra } from "@/hooks/useEscapeCierra";
import { useRegistroError } from "@/hooks/useFocoError";
import { esEscritorio } from "../layout/anchosPanel";
import {
  MARGEN_SELECCION,
  RADIO_CONTENEDOR,
  RADIO_HOJA,
  RADIO_SELECCION,
} from "./medidasVentana";

export type OpcionDesplegable<T extends string | number> = { valor: T; etiqueta: string };

type Props<T extends string | number> = {
  opciones: readonly OpcionDesplegable<T>[];
  valor: T | null;
  onCambiar: (valor: T) => void;
  // Etiqueta visible arriba del campo
  etiqueta: string;
  // Qué se elige, para el lector de pantalla
  ayuda?: string;
  // Qué corregir; se muestra debajo
  error?: string | null;
  obligatorio?: boolean;
  // Texto cuando no hay nada elegido
  placeholder: string;
  // Título de la lista (por defecto la etiqueta)
  titulo?: string;
  // Muestra un buscador arriba de la lista. Solo para listas largas de nombres (departamento,
  // municipio, zona horaria); no para números, tiempos ni opciones fijas.
  buscable?: boolean;
  deshabilitado?: boolean;
  style?: StyleProp<ViewStyle>;
};

// Alto fijo de cada opción: permite abrir la lista ya desplazada hasta la opción elegida (ej. las
// horas). En computador la fila es más baja (sigue en 44 px tocables).
const ALTO_OPCION = 52;
const ALTO_OPCION_ANCLADA = 44;

// Relleno interior de la hoja (celular)
const RELLENO_LISTA = 16;

// Lista anclada (computador): separación del campo, distancia mínima al borde de la pantalla
// y alto máximo
const SEPARACION_ANCLADA = 4;
const BORDE_PANTALLA = 8;
const ALTO_MAX_ANCLADA = 360;
// Celular: la hoja llega como máximo al 70 % del alto de la pantalla
const ALTO_MAX_HOJA = 0.7;

// Relleno de las opciones en la lista anclada: el texto queda alineado con el del campo
// (14 de relleno del campo = 1 de borde de la lista + MARGEN_SELECCION + este relleno)
const RELLENO_OPCION_ANCLADA = 14 - 1 - MARGEN_SELECCION;

// Marca de las opciones en el DOM, para moverse entre ellas con las flechas
const ID_OPCION = "opcion-desplegable";

type Ancla = { x: number; y: number; ancho: number; alto: number };

// Sin tildes ni mayúsculas, para buscar "bogota" y encontrar "BOGOTÁ, D.C."
const simplificar = (texto: string) =>
  texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// Campo que abre una lista para elegir una opción.
// - Computador (web desde ANCHO_PANEL_ANCHO, ver esEscritorio): la lista se abre pegada debajo del campo (o
//   encima si no cabe), con su mismo ancho y sin oscurecer la página.
// - Celular: hoja desde abajo, como VentanaFormulario.
// Se cierra con Escape, tocando fuera o eligiendo; en la web las flechas recorren las opciones.
export default function Desplegable<T extends string | number>({
  opciones,
  valor,
  onCambiar,
  etiqueta,
  ayuda,
  error,
  obligatorio = false,
  placeholder,
  titulo,
  buscable = false,
  deshabilitado = false,
  style,
}: Props<T>) {
  const { colors } = useAppTheme();
  const [abierto, setAbierto] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const { width, height } = useWindowDimensions();
  const anclada = esEscritorio(width);
  const [ancla, setAncla] = useState<Ancla | null>(null);
  // Hoja con buscador: alto con todas las opciones al abrir. Se conserva al filtrar para que la
  // lista no salte bajo el dedo mientras se escribe.
  const [altoHoja, setAltoHoja] = useState<number | null>(null);
  const { bottom } = useSafeAreaInsets();
  // Con error, el formulario puede llevar el foco a este campo al enviar (hooks/useFocoError)
  const refCampo = useRef<ComponentRef<typeof View>>(null);
  useRegistroError(refCampo, error);
  const refLista = useRef<ComponentRef<typeof View>>(null);
  // Id estable del mensaje de error: el botón lo anuncia como su descripción (solo con error)
  const idError = idMensajeError(useId());

  const conBuscador = buscable;
  const altoOpcion = anclada ? ALTO_OPCION_ANCLADA : ALTO_OPCION;
  const elegida = opciones.find((o) => o.valor === valor);
  const visibles = useMemo(() => {
    const texto = simplificar(busqueda.trim());
    return texto ? opciones.filter((o) => simplificar(o.etiqueta).includes(texto)) : opciones;
  }, [opciones, busqueda]);

  // Al abrir el buscador está vacío: la lista muestra todas las opciones y el índice sirve
  const indiceElegido = opciones.findIndex((o) => o.valor === valor);

  // Posición del campo en la pantalla, para pegar la lista a él
  const medir = (luego?: () => void) => {
    const campo = refCampo.current;
    if (!campo) return;
    campo.measureInWindow((x, y, ancho, alto) => {
      setAncla({ x, y, ancho, alto });
      luego?.();
    });
  };

  const abrir = () => {
    if (anclada) medir(() => setAbierto(true));
    else setAbierto(true);
  };

  const cerrar = () => {
    setAbierto(false);
    setBusqueda("");
    setAltoHoja(null);
  };

  // Web: Escape cierra solo la lista (no la ventana de abajo, si está dentro de un formulario)
  useEscapeCierra(abierto, cerrar, refLista);

  // Si cambia el tamaño de la ventana con la lista abierta, la vuelve a pegar al campo
  useEffect(() => {
    if (abierto && anclada) medir();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, height]);

  // Web: al abrir, el foco va a la opción elegida (o a la primera). En computador, si hay buscador,
  // va al buscador; en celular no, para no abrir el teclado encima de la lista.
  const enfocarBuscador = conBuscador && anclada;
  useEffect(() => {
    if (!abierto || Platform.OS !== "web") return;
    let cuadro = 0;
    let intentos = 0;
    const enfocar = () => {
      const lista = refLista.current as unknown as HTMLElement | null;
      const destino = enfocarBuscador
        ? lista?.querySelector<HTMLElement>("input")
        : (lista?.querySelector<HTMLElement>(`[data-testid="${ID_OPCION}"][aria-selected="true"]`) ??
          lista?.querySelector<HTMLElement>(`[data-testid="${ID_OPCION}"]`));
      // El Modal muestra su contenido unos cuadros después de abrir: se insiste hasta que el foco
      // quede puesto
      if (destino) destino.focus({ preventScroll: !enfocarBuscador });
      if ((!destino || document.activeElement !== destino) && intentos++ < 30)
        cuadro = requestAnimationFrame(enfocar);
    };
    cuadro = requestAnimationFrame(enfocar);
    return () => cancelAnimationFrame(cuadro);
  }, [abierto, enfocarBuscador]);

  // Web: flechas arriba/abajo pasan de una opción a otra (desde el buscador, a la primera);
  // Enter o Espacio eligen la que tiene el foco. Escucha en el documento mientras está abierta
  // (react-native-web no pasa onKeyDown a un View).
  useEffect(() => {
    if (!abierto || Platform.OS !== "web" || typeof document === "undefined") return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      const lista = refLista.current as unknown as HTMLElement | null;
      if (!lista || !lista.contains(document.activeElement)) return;
      const items = Array.from(lista.querySelectorAll<HTMLElement>(`[data-testid="${ID_OPCION}"]`));
      if (items.length === 0) return;
      e.preventDefault();
      const actual = items.indexOf(document.activeElement as HTMLElement);
      const siguiente =
        e.key === "ArrowDown"
          ? Math.min(actual + 1, items.length - 1)
          : actual < 0
            ? items.length - 1
            : Math.max(actual - 1, 0);
      items[siguiente].focus({ preventScroll: true });
      items[siguiente].scrollIntoView({ block: "nearest" });
    };
    // En captura: el campo de búsqueda detiene la tecla antes de que suba al documento
    document.addEventListener("keydown", alTeclear, true);
    return () => document.removeEventListener("keydown", alTeclear, true);
  }, [abierto]);

  // Lista anclada: debajo del campo si cabe (o si hay más espacio abajo que arriba); si no, encima
  let posicion: ViewStyle | null = null;
  if (anclada && ancla) {
    const altoContenido = conBuscador
      ? ALTO_MAX_ANCLADA
      : opciones.length * altoOpcion + 2 * MARGEN_SELECCION + 2;
    const deseado = Math.min(ALTO_MAX_ANCLADA, altoContenido);
    const espacioAbajo = height - (ancla.y + ancla.alto) - SEPARACION_ANCLADA - BORDE_PANTALLA;
    const espacioArriba = ancla.y - SEPARACION_ANCLADA - BORDE_PANTALLA;
    const abajo = espacioAbajo >= deseado || espacioAbajo >= espacioArriba;
    posicion = {
      left: ancla.x,
      width: ancla.ancho,
      ...(abajo
        ? { top: ancla.y + ancla.alto + SEPARACION_ANCLADA, maxHeight: Math.min(ALTO_MAX_ANCLADA, espacioAbajo) }
        : { bottom: height - ancla.y + SEPARACION_ANCLADA, maxHeight: Math.min(ALTO_MAX_ANCLADA, espacioArriba) }),
    };
  }

  return (
    <>
      <View style={[styles.contenedor, style]}>
        <Text style={[styles.etiqueta, { color: colors.textPrimary }]}>
          {etiqueta}
          {obligatorio ? " *" : ""}
        </Text>
        <Tocable
          ref={refCampo}
          accessibilityRole="button"
          accessibilityLabel={`${etiqueta}${obligatorio ? ", obligatorio" : ""}: ${
            elegida?.etiqueta ?? "sin elegir"
          }`}
          accessibilityHint={[error ? `Error: ${error}` : null, ayuda ?? "Abre la lista de opciones"]
            .filter(Boolean)
            .join(". ")}
          aria-invalid={Boolean(error)}
          {...atributosError(idError, error)}
          accessibilityState={{ disabled: deshabilitado, expanded: abierto }}
          disabled={deshabilitado}
          onPress={abrir}
          style={[
            styles.campo,
            {
              backgroundColor: colors.inputBg,
              borderColor: error ? colors.error : colors.inputBorder,
            },
            error ? styles.campoConError : null,
            deshabilitado && styles.deshabilitado,
          ]}
        >
          <Text
            numberOfLines={1}
            style={[styles.texto, { color: elegida ? colors.textPrimary : colors.textSecondary }]}
          >
            {elegida?.etiqueta ?? placeholder}
          </Text>
          <Ionicons name={abierto ? "chevron-up" : "chevron-down"} size={18} color={colors.textSecondary} />
        </Tocable>
        {error ? (
          <Text nativeID={idError} accessibilityLiveRegion="polite" style={[styles.error, { color: colors.error }]}>
            {error}
          </Text>
        ) : null}
      </View>

      <Modal
        visible={abierto && (!anclada || ancla !== null)}
        transparent
        animationType={anclada ? "none" : "slide"}
        onRequestClose={cerrar}
        aria-label={titulo ?? etiqueta}
      >
        <View style={[styles.raiz, !anclada && styles.raizHoja]}>
          <View
            ref={refLista}
            onLayout={(e) => {
              if (!anclada && conBuscador && altoHoja === null) setAltoHoja(e.nativeEvent.layout.height);
            }}
            style={[
              styles.tarjeta,
              anclada
                ? [styles.anclada, posicion]
                : [styles.hoja, { paddingBottom: RELLENO_LISTA + bottom }],
              // Nunca por encima del máximo actual (70 %): si la pantalla se encoge con la hoja
              // abierta (giro, teclado), el buscador sigue a la vista
              !anclada && altoHoja !== null && { minHeight: Math.min(altoHoja, height * ALTO_MAX_HOJA) },
              { backgroundColor: colors.cardBg, borderColor: colors.cardBorder },
            ]}
          >
            {!anclada ? (
              <>
                <View style={[styles.asa, { backgroundColor: colors.cardBorder }]} />
                <Text style={[styles.titulo, { color: colors.primaryText }]}>{titulo ?? etiqueta}</Text>
              </>
            ) : null}
            {conBuscador ? (
              <View style={anclada && styles.buscadorAnclado}>
                <CampoTexto
                  etiqueta="Buscar"
                  ayuda="Filtra la lista mientras escribes. Con la flecha abajo pasas a las opciones"
                  placeholder="ej: escribe parte del nombre"
                  value={busqueda}
                  onChangeText={setBusqueda}
                  autoCorrect={false}
                />
              </View>
            ) : null}
            <FlatList
              data={visibles}
              style={[styles.lista, !anclada && styles.listaHoja]}
              keyExtractor={(o) => String(o.valor)}
              keyboardShouldPersistTaps="handled"
              initialNumToRender={20}
              {...(indiceElegido > 2
                ? {
                    initialScrollIndex: indiceElegido - 2,
                    getItemLayout: (_: unknown, i: number) => ({
                      length: altoOpcion,
                      offset: altoOpcion * i,
                      index: i,
                    }),
                  }
                : {})}
              ListEmptyComponent={
                <Text style={[styles.vacio, { color: colors.textSecondary }]}>Sin resultados</Text>
              }
              renderItem={({ item }) => {
                const activa = item.valor === valor;
                return (
                  <Tocable
                    testID={ID_OPCION}
                    accessibilityRole="button"
                    accessibilityState={{ selected: activa }}
                    aria-selected={activa}
                    accessibilityLabel={item.etiqueta}
                    accessibilityHint={`Elige esta opción para ${etiqueta.toLowerCase()}`}
                    onPress={() => {
                      onCambiar(item.valor);
                      cerrar();
                    }}
                    style={({ hovered }: PressableStateCallbackType & { hovered?: boolean }) => [
                      styles.opcion,
                      anclada && styles.opcionAnclada,
                      // En computador, el mouse encima marca la opción con el mismo fondo, más tenue
                      anclada && hovered && !activa && { backgroundColor: colors.opcionHoverBg },
                      activa && { backgroundColor: colors.cardSelectedBg },
                      { height: altoOpcion, paddingVertical: 0 },
                    ]}
                  >
                    <Text
                      numberOfLines={2}
                      style={[
                        styles.textoOpcion,
                        { color: activa ? colors.primaryText : colors.textPrimary },
                        activa && styles.activa,
                      ]}
                    >
                      {item.etiqueta}
                    </Text>
                    {activa ? <Ionicons name="checkmark" size={18} color={colors.primaryText} /> : null}
                  </Tocable>
                );
              }}
            />
          </View>
          {/* Fuera de la lista: tocar cierra. Anclada no oscurece la página. Va después de la lista
              (y detrás, con zIndex) para que el Modal de la web no le dé el foco al abrir. */}
          <Pressable
            style={[styles.fondo, !anclada && { backgroundColor: COLORES.velo }]}
            onPress={cerrar}
            accessibilityLabel="Cerrar la lista"
            accessibilityHint="Cierra la lista sin cambiar la opción elegida"
          />
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  contenedor: { marginBottom: 12 },
  etiqueta: { fontSize: 13, fontWeight: "600", marginBottom: 6 },
  campo: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    gap: 8,
  },
  campoConError: { borderWidth: 2 },
  error: { fontSize: 12, marginTop: 4, lineHeight: 16 },
  deshabilitado: { opacity: 0.5 },
  texto: { flex: 1, fontSize: 14 },
  raiz: { flex: 1 },
  raizHoja: { justifyContent: "flex-end" },
  fondo: { ...StyleSheet.absoluteFill, zIndex: 0 },
  tarjeta: { borderWidth: 1, zIndex: 1 },
  // Computador: pegada al campo; las opciones quedan a MARGEN_SELECCION del borde
  anclada: {
    position: "absolute",
    padding: MARGEN_SELECCION,
    borderRadius: RADIO_CONTENEDOR,
    boxShadow: "0 8px 24px rgba(0, 0, 0, 0.18)",
  } as ViewStyle,
  buscadorAnclado: { paddingHorizontal: RELLENO_OPCION_ANCLADA, paddingTop: 8 },
  // Celular: hoja desde abajo
  hoja: {
    padding: RELLENO_LISTA,
    // Se ajusta al contenido (título + buscador + opciones) hasta el 70 % de la pantalla; más
    // largo, la lista hace scroll por dentro. Abajo: 16 px más el área segura, sin hueco.
    maxHeight: `${ALTO_MAX_HOJA * 100}%`,
    borderTopLeftRadius: RADIO_HOJA,
    borderTopRightRadius: RADIO_HOJA,
    borderBottomWidth: 0,
    paddingTop: 8,
  },
  asa: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, marginBottom: 12 },
  titulo: { fontSize: 13, fontWeight: "bold", letterSpacing: 1, marginBottom: 10 },
  // En la hoja, la lista se extiende sobre el relleno hasta quedar a MARGEN_SELECCION del borde;
  // cada opción devuelve esa distancia como relleno, así el texto queda alineado con el título
  // Se encoge para caber en el alto máximo y hace scroll por dentro
  lista: { flexGrow: 0, flexShrink: 1 },
  listaHoja: { marginHorizontal: MARGEN_SELECCION - RELLENO_LISTA },
  opcion: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    paddingHorizontal: RELLENO_LISTA - MARGEN_SELECCION,
    borderRadius: RADIO_SELECCION,
  },
  opcionAnclada: { paddingHorizontal: RELLENO_OPCION_ANCLADA },
  textoOpcion: { flexShrink: 1, fontSize: 15, lineHeight: 18 },
  activa: { fontWeight: "bold" },
  vacio: { textAlign: "center", paddingVertical: 20 },
});
